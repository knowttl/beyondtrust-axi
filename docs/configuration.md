# Configuration

No command writes beyondtrust-axi profile configuration or discovers it from the current directory.
For agent configuration installed by setup hooks, see [Use with your agent](../README.md#use-with-your-agent).
Config precedence is --config, BEYONDTRUST_AXI_CONFIG, then the platform path.
Profile precedence is --profile, BEYONDTRUST_AXI_PROFILE, complete environment profile, config defaultProfile, then sole file profile.
File metadata never mixes with environment profile fields; SecretRefs may explicitly name environment variables.
The default SecretRef alone does not select an environment profile.

```json
{
  "version": 1,
  "defaultProfile": "example",
  "profiles": {
    "example": {
      "host": "example-services.pm.beyondtrustcloud.com",
      "clientId": "synthetic-client",
      "clientSecret": { "env": "BEYONDTRUST_AXI_CLIENT_SECRET" }
    }
  }
}
```

The PM Cloud API host is a lowercase DNS name in the documented organization-specific services form, such as `example-services.pm.beyondtrustcloud.com`, ending in `.beyondtrustcloud.com`, with no scheme, port or path.
Userinfo and IP addresses are also refused.
For HTTPS transport protections, see [Safety](../README.md#safety).
clientSecret accepts only an env or absolute file SecretRef, never an inline value.
Omitting clientSecret uses BEYONDTRUST_AXI_CLIENT_SECRET.
Config, secret and all write input files must be regular, owned by the current user and not symlinks.
POSIX config and write input files cannot be group/other writable; secret files must have no group/other permissions (use 0600).
On Windows, auth status and write input reads require a protected DACL granting FullControl only to the current user, SYSTEM and Administrators.
Discovery does not resolve secret files; auth status validates them locally and never exchanges a token.
Secret files strip a BOM and trailing whitespace; secrets and their escaped/encoded forms are redacted before output truncation.
Percent escapes of a secret are matched with their hex digits in any case, and a secret of at least 8 characters is also hidden in base64 and base64url form, plain, percent-encoded or JSON-escaped.

| Variable | Purpose | Default |
|---|---|---|
| BEYONDTRUST_AXI_CONFIG | Config path override | Platform path |
| BEYONDTRUST_AXI_PROFILE | Named file profile | Selection precedence |
| BEYONDTRUST_AXI_HOST | Environment profile host | Required with client ID and secret |
| BEYONDTRUST_AXI_CLIENT_ID | Environment profile client ID | Required with host and secret |
| BEYONDTRUST_AXI_CLIENT_SECRET | Default secret source | Required for env profile |
| BEYONDTRUST_AXI_READ_ONLY | 1/true refuses every write, 0/false adds no restriction | Unset |
| BEYONDTRUST_AXI_HOSTED | 1/true marks a hosted run, as BEYONDTRUST_AXI_WRITE_LOG also does, 0/false adds nothing | Unset |
| BEYONDTRUST_AXI_SHOW_SECRETS | Environment profile only: 1/true shows secret values the API returns, 0/false hides them | Unset, hidden |
| XDG_CONFIG_HOME | Absolute Unix config base | ~/.config |
| XDG_STATE_HOME | Absolute Unix state base | ~/.local/state |
| APPDATA | Absolute Windows config base | ~/AppData/Roaming |
| LOCALAPPDATA | Absolute Windows state base | ~/AppData/Local |

Unix defaults are ~/.config/beyondtrust-axi/config.json and ~/.local/state/beyondtrust-axi.
Windows defaults use APPDATA/beyondtrust-axi/config.json and LOCALAPPDATA/beyondtrust-axi.
Windows ignores XDG; relative base overrides use platform defaults.
Partial environment profiles fail closed unless --profile or BEYONDTRUST_AXI_PROFILE selects a file profile.
Unknown profile fields and invalid read-only or show-secrets values fail closed.

## Reads, writes and secrets

The API account's own roles in the tenant decide what a command may do, and the profile settings below only add restrictions.
With no setting, a file profile or an environment profile allows reads, downloads and writes.
Every write still needs a preview, `--execute`, the exact `--confirm` and a durable redacted intent before one send, and deletes also need the exact `--confirm-delete`.
`BEYONDTRUST_AXI_READ_ONLY=true` refuses every write and wins over every profile setting.

| Setting | Absent | Present |
|---|---|---|
| writes.allowWrites | Writes allowed | false refuses every write, true allows every write unless an operations list restricts it |
| writes.operations | Every write allowed | Only the listed operations, and an empty list allows none |
| writes.allowDeletes | Deletes allowed, unless the profile has an operations list | false refuses deletes, true allows the deletes the other settings allow |
| downloads.allow | Downloads allowed | false refuses downloads |
| showSecrets | Secret values the API returns are hidden | true shows them |

Downloads read from the API and save one new private file, so they follow reading, and the new-file-only, 0600 and 50 MiB rules always apply.
A profile with an operations list keeps its earlier meaning that deletes need `writes.allowDeletes: true`, and with a list `policy delete --force` also needs `policy.delete.force` in it.
Environment profiles have no `writes` or `downloads` object, so only BEYONDTRUST_AXI_READ_ONLY restricts them, and BEYONDTRUST_AXI_SHOW_SECRETS sets their showSecrets.
The show-secrets setting is never a command line flag, and the profile's client secret and access tokens are never shown.
When Artium hosts the tool it sets BEYONDTRUST_AXI_WRITE_LOG or BEYONDTRUST_AXI_HOSTED=1, and absent settings then keep writes, deletes and downloads off and secrets hidden, because Artium passes the settings it allows explicitly.
A hosted run without showSecrets also reads as 0.1.8 did: credential fields such as a SCIM user's `password` are left out of answers, `--fields` refuses them, and no secrets notice is added.
Its write refusals with HTTP 401 or 403 also keep 0.1.8's fixed text and never include the API's reason.
Every hosted run refuses more than 20 explicit targets in one write before any request, and a filter selection has no such limit.
No command writes a profile, so no command adds restrictive defaults.
Setting permissions does not enable unimplemented commands; see the [current command overview](../README.md#what-it-covers).
