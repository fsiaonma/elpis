Elpis 3.1.0 adds two project starters and four optional Codex skills. Existing apps can keep their configuration and adopt individual tools.

```sh
npm install --save-exact @fsiaonma/elpis@3.1.0
node node_modules/@fsiaonma/elpis/starter/start.cjs web my-web
node node_modules/@fsiaonma/elpis/starter/start.cjs agent my-agent
```

Both commands preview the files. Add `--write` only after reviewing the target directory. Each project includes a capability manifest, handoff instructions and a first test. Use `elpis delivery` to plan verification for a change.

For an offline check, copy `node_modules/@fsiaonma/elpis/examples/stock` to a new `stock` directory under your project. Run `node check.js` and `node agent.js` from that directory. Expect `stock.read OK` and `answer-mismatch -> passed`.

For authorized execution records, applications can opt into `ai.store.trace.mode = 'summary'`. Check the run ID against trusted execution evidence. Existing records stay unchanged. Restore the previous retention policy before rolling back to 3.0.0, which ignores this option.

Requires Node.js 22.12.0 or newer. Declare any direct use of `superagent` or `generate-password` in your own manifest.

[Development guide](https://github.com/fsiaonma/elpis/blob/v3.1.0/DEVELOPMENT.md) · [Upgrade and rollback](https://github.com/fsiaonma/elpis/blob/v3.1.0/docs/guide/upgrade-3.0.md) · [Changes](https://github.com/fsiaonma/elpis/compare/v3.0.0...v3.1.0) · [npm](https://www.npmjs.com/package/@fsiaonma/elpis/v/3.1.0)

### Verify the npm archive

Compare `npm view @fsiaonma/elpis@3.1.0 dist.integrity` with this SHA-512 value and the integrity in your lockfile.

```text
sha512-pnQu4ejKr4ChXapkh/QOZfq5OLzPRfVJNIrygfyyaiep7NtDXkdc+c979oPjr9OxD6aY4mBPGC0LXENRmZz72Q==
```
