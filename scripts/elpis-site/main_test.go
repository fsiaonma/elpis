package main

import (
	"bytes"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestWebsite(t *testing.T) {
	revision = "1111111111111111111111111111111111111111"
	h, err := handler()
	if err != nil {
		t.Fatal(err)
	}
	for _, c := range []struct {
		path, want string
		status     int
	}{
		{"/ready", "ok", 200}, {"/version", revision, 200}, {"/", "Elpis", 200},
		{"/assets/favicon.svg", "<svg", 200}, {"/docs.bundle.js", "window.DOCS_BUNDLE", 200},
		{"/en/home/", "Elpis", 200}, {"/read/", "Elpis", 200}, {"/assets/", "", 404},
		{"/.env", "", 404}, {"/build.mjs", "", 404}, {"/recommendation-demo.cjs", "", 404}, {"/tls/tls.key", "", 404}, {"/unknown", "", 404},
	} {
		r := httptest.NewRequest(http.MethodGet, c.path, nil)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != c.status || !bytes.Contains(w.Body.Bytes(), []byte(c.want)) {
			t.Errorf("%s got %d, missing %s", c.path, w.Code, c.want)
		}
		if c.path == "/version" && w.Body.String() != revision {
			t.Fatal("revision must be exact")
		}
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest("POST", "/version", nil))
	if w.Code != 405 {
		t.Fatalf("POST %d", w.Code)
	}
	revision = "main"
	if _, err := handler(); err == nil {
		t.Fatal("unlocked revision")
	}
}

func TestTLS(t *testing.T) {
	dir := t.TempDir()
	if cfg, err := tlsConfig(dir); cfg != nil || err != nil {
		t.Fatal("no files should allow HTTP")
	}
	if err := os.WriteFile(filepath.Join(dir, "tls.crt"), []byte("invalid"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := tlsConfig(dir); err == nil {
		t.Fatal("partial TLS")
	}
	if err := os.WriteFile(filepath.Join(dir, "tls.key"), []byte("invalid"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := tlsConfig(dir); err == nil {
		t.Fatal("corrupt TLS")
	}
}

func TestActiveProbe(t *testing.T) {
	revision = "1111111111111111111111111111111111111111"
	h, err := handler()
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		path string
		ok   bool
	}{{"", true}, {"/ready", false}, {"/version", false}, {"/", false}, {"/docs.bundle.js", false}, {"/assets/favicon.svg", false}} {
		tr := roundTrip(func(r *http.Request) (*http.Response, error) {
			w := httptest.NewRecorder()
			if r.URL.Path == tc.path {
				io.WriteString(w, "bad")
			} else {
				h.ServeHTTP(w, r)
			}
			return w.Result(), nil
		})
		if (probe(&http.Client{Transport: tr}, revision) == nil) != tc.ok {
			t.Errorf("wrong decision on %s", tc.path)
		}
	}
}

type roundTrip func(*http.Request) (*http.Response, error)

func (r roundTrip) RoundTrip(req *http.Request) (*http.Response, error) { return r(req) }
