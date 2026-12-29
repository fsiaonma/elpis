# Private security reports · 私下报告安全问题

Please keep suspected vulnerabilities out of public issues, pull requests, comments and CI logs. 如果怀疑存在越权、敏感数据暴露或其他安全问题，请勿在公开渠道贴出细节或演示。

1. Open [Security](https://github.com/fsiaonma/elpis/security). If **Report a vulnerability** is visible when signed in, follow [GitHub’s private reporting instructions](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately). 该按钮取决于仓库设置，未显示时请用下一种方式。
2. Find the current maintainer’s email in the public [npm package metadata](https://registry.npmjs.org/@fsiaonma%2felpis/latest) under `maintainers`. Use the command below to read the address directly. 私下给 npm 列出的维护者发送主题为 `[Elpis security] Private contact request` 的邮件，先确认收件人和后续安全沟通方式。第一封邮件只提供受影响版本、问题类别和可回复地址。

```sh
npm view @fsiaonma/elpis maintainers --json --registry=https://registry.npmjs.org
```

If neither channel works, request a private contact without posting the finding. Never include credentials, production traces, customer information or live access links. 联系方式失效时仅询问私密联系渠道，保留报告。

After the maintainer confirms a private channel, include the exact package version or commit, affected configuration, expected authorization boundary, observed impact and a minimal reproduction with synthetic data from your own authorized environment. State whether the current release is affected or untested. Coordinate disclosure privately. 请分别说明已测版本和未知范围。本页不承诺响应期限、修复时间或旧版维护周期。
