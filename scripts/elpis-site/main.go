// Static documentation only. No repository, shell or credentials in the image.
package main

import (
	"bytes"
	"context"
	"crypto/tls"
	"embed"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log"
	"mime"
	"net/http"
	"os"
	"os/signal"
	"path"
	"regexp"
	"strings"
	"syscall"
	"time"
)

//go:embed public
var content embed.FS
var revision string

func handler() (http.Handler, error) {
	if !regexp.MustCompile("^[0-9a-f]{40}$").MatchString(revision) {
		return nil, errors.New("invalid site revision")
	}
	root, err := fs.Sub(content, "public")
	if err != nil {
		return nil, err
	}
	for name, marker := range map[string]string{"index.html": "Elpis", "docs.bundle.js": "window.DOCS_BUNDLE", "assets/favicon.svg": "<svg"} {
		data, err := fs.ReadFile(root, name)
		if err != nil || !bytes.Contains(data, []byte(marker)) {
			return nil, fmt.Errorf("missing required asset %s", name)
		}
	}
	_ = mime.AddExtensionType(".md", "text/markdown; charset=utf-8")
	_ = mime.AddExtensionType(".svg", "image/svg+xml")
	_ = mime.AddExtensionType(".webp", "image/webp")
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "no-cache")
		if r.Method != "GET" && r.Method != "HEAD" {
			w.Header().Set("Allow", "GET, HEAD")
			w.WriteHeader(405)
			return
		}
		if r.URL.Path == "/ready" || r.URL.Path == "/version" {
			w.Header().Set("Content-Type", "text/plain; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			value := revision
			if r.URL.Path == "/ready" {
				value = "ok"
			}
			if r.Method == "GET" {
				io.WriteString(w, value)
			}
			return
		}
		name := strings.TrimPrefix(r.URL.Path, "/")
		if strings.HasSuffix(r.URL.Path, "/") {
			name += "index.html"
		}
		if !fs.ValidPath(name) || strings.Contains(name, "\\") || strings.HasPrefix(name, ".") {
			http.NotFound(w, r)
			return
		}
		file, err := root.Open(name)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		defer file.Close()
		stat, err := file.Stat()
		if err != nil {
			w.WriteHeader(500)
			return
		}
		if stat.IsDir() {
			if _, err := fs.Stat(root, name+"/index.html"); err == nil {
				http.Redirect(w, r, "./"+path.Base(name)+"/", http.StatusMovedPermanently)
			} else {
				http.NotFound(w, r)
			}
			return
		}
		reader, ok := file.(io.ReadSeeker)
		if !ok {
			w.WriteHeader(500)
			return
		}
		w.Header().Set("ETag", fmt.Sprintf("%q", revision))
		http.ServeContent(w, r, name, time.Time{}, reader)
	}), nil
}

func tlsConfig(dir string) (*tls.Config, error) {
	crt, key := path.Join(dir, "tls.crt"), path.Join(dir, "tls.key")
	_, ce := os.Lstat(crt)
	_, ke := os.Lstat(key)
	if errors.Is(ce, os.ErrNotExist) && errors.Is(ke, os.ErrNotExist) {
		return nil, nil
	}
	pair, err := tls.LoadX509KeyPair(crt, key)
	if err != nil {
		return nil, errors.New("invalid site TLS mount")
	}
	return &tls.Config{MinVersion: tls.VersionTLS12, Certificates: []tls.Certificate{pair}}, nil
}

func probe(client *http.Client, expected string) error {
	for _, route := range []string{"/ready", "/version", "/", "/docs.bundle.js", "/assets/favicon.svg"} {
		var wanted []byte
		switch route {
		case "/ready":
			wanted = []byte("ok")
		case "/version":
			wanted = []byte(expected)
		default:
			key := "public" + route
			if route == "/" {
				key += "index.html"
			}
			var err error
			wanted, err = content.ReadFile(key)
			if err != nil {
				return err
			}
		}
		res, err := client.Get("http://127.0.0.1:8080" + route)
		if err != nil {
			return err
		}
		actual, err := io.ReadAll(io.LimitReader(res.Body, int64(len(wanted)+1)))
		res.Body.Close()
		if err != nil || res.StatusCode != 200 || !bytes.Equal(wanted, actual) {
			return fmt.Errorf("site check failed on %s", route)
		}
	}
	return nil
}

func main() {
	if len(os.Args) == 3 && os.Args[1] == "-check" {
		client := &http.Client{Timeout: 4 * time.Second, Transport: &http.Transport{}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
		if err := probe(client, os.Args[2]); err != nil {
			log.Fatal(err)
		}
		return
	}
	if len(os.Args) != 1 {
		log.Fatal("unsupported option")
	}
	h, err := handler()
	if err != nil {
		log.Fatal(err)
	}
	config, err := tlsConfig("/tls")
	if err != nil {
		log.Fatal(err)
	}
	server := func(addr string) *http.Server {
		return &http.Server{Addr: addr, Handler: h, ReadHeaderTimeout: 5 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 32768}
	}
	httpServer, httpsServer := server(":8080"), server(":8443")
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)
	defer stop()
	failure := make(chan error, 2)
	if config != nil {
		httpsServer.TLSConfig = config
		go func() { failure <- httpsServer.ListenAndServeTLS("", "") }()
	}
	go func() { failure <- httpServer.ListenAndServe() }()
	select {
	case err := <-failure:
		log.Fatal(err)
	case <-ctx.Done():
		wait, cancel := context.WithTimeout(context.Background(), 8*time.Second)
		defer cancel()
		_ = httpServer.Shutdown(wait)
		_ = httpsServer.Shutdown(wait)
	}
}
