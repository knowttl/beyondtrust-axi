# Changelog

## [0.2.2](https://github.com/knowttl/beyondtrust-axi/compare/v0.2.1...v0.2.2) (2026-12-24)


### Bug Fixes

* hide the end of a base64 client secret and decoded link passwords ([44316ff](https://github.com/knowttl/beyondtrust-axi/commit/44316ff0438f4c82c25b3e90d296705e6b7d519a))
* keep the 20 target limit and fixed refusal text in hosted runs ([#89](https://github.com/knowttl/beyondtrust-axi/issues/89)) ([44316ff](https://github.com/knowttl/beyondtrust-axi/commit/44316ff0438f4c82c25b3e90d296705e6b7d519a))

## [0.2.1](https://github.com/knowttl/beyondtrust-axi/compare/v0.2.0...v0.2.1) (2026-12-24)


### Bug Fixes

* keep hosted reads as 0.1.8 without showSecrets, accept BEYONDTRUST_AXI_HOSTED, and hide the client secret in every escape case ([#87](https://github.com/knowttl/beyondtrust-axi/issues/87)) ([32da29e](https://github.com/knowttl/beyondtrust-axi/commit/32da29edff4429f19ae21eaeb952ea0cd25b8167))

## [0.2.0](https://github.com/knowttl/beyondtrust-axi/compare/v0.1.8...v0.2.0) (2026-12-23)


### ⚠ BREAKING CHANGES

* A profile with no writes or downloads setting, and any environment profile, can now send writes, deletes and downloads that the API account is allowed to make, still only after a preview and exact confirmation. To keep the old behaviour, set BEYONDTRUST_AXI_READ_ONLY=true, or set writes.allowWrites to false and downloads.allow to false in the profile. Vendor-returned secret fields now appear as ***redacted*** instead of being omitted.

### Features

* add selective test command with shared-file fallback ([#71](https://github.com/knowttl/beyondtrust-axi/issues/71)) ([d700990](https://github.com/knowttl/beyondtrust-axi/commit/d70099049ed36c45c1328cd3f2936b789947012b))
* let the API account's permissions decide reads and writes, with optional restrictions and a secrets switch ([#86](https://github.com/knowttl/beyondtrust-axi/issues/86)) ([f1b567d](https://github.com/knowttl/beyondtrust-axi/commit/f1b567d8a15be40c32dfc2c6243c569b4de6a1c6))
* publish command effects and drop the tool-only twenty-target cap ([#84](https://github.com/knowttl/beyondtrust-axi/issues/84)) ([1e8adbe](https://github.com/knowttl/beyondtrust-axi/commit/1e8adbe229e3aaff4f38d2e1c69524923e7364d8))


### Bug Fixes

* drop trailing spaces and doubled periods from command descriptions ([#81](https://github.com/knowttl/beyondtrust-axi/issues/81)) ([ba6ee1a](https://github.com/knowttl/beyondtrust-axi/commit/ba6ee1a1d7e879e932240e02477a7cae8912327c))
* leave Codex config.toml untouched when installing hooks ([#85](https://github.com/knowttl/beyondtrust-axi/issues/85)) ([95fa264](https://github.com/knowttl/beyondtrust-axi/commit/95fa264cf0324e12e8a68363d398891e0b17112d))

## [0.1.8](https://github.com/knowttl/beyondtrust-axi/compare/v0.1.7...v0.1.8) (2026-11-02)


### Bug Fixes

* align --fields discovery with selectable read columns ([#69](https://github.com/knowttl/beyondtrust-axi/issues/69)) ([8766b4c](https://github.com/knowttl/beyondtrust-axi/commit/8766b4c0b60e948ce7c1abc22ef8d8e25eea9a51))
* build before typechecking in lint script ([#67](https://github.com/knowttl/beyondtrust-axi/issues/67)) ([d40bc81](https://github.com/knowttl/beyondtrust-axi/commit/d40bc81e3f110571f7f7665a5d5c3dcc9c952958))
* omit preview-only fields from sent write results ([#68](https://github.com/knowttl/beyondtrust-axi/issues/68)) ([371123d](https://github.com/knowttl/beyondtrust-axi/commit/371123d203b2318c1078c24a551f499ed8e0f82e))
* use command-scoped help for unknown row fields ([#64](https://github.com/knowttl/beyondtrust-axi/issues/64)) ([ac12388](https://github.com/knowttl/beyondtrust-axi/commit/ac12388dcc38b5b04407bdf49d389a18e087c2af))

## [0.1.7](https://github.com/knowttl/beyondtrust-axi/compare/v0.1.6...v0.1.7) (2026-11-02)


### Bug Fixes

* accept partial SCIM list pages with echoed itemsPerPage ([#63](https://github.com/knowttl/beyondtrust-axi/issues/63)) ([ee40b9d](https://github.com/knowttl/beyondtrust-axi/commit/ee40b9d7ae018de3de0ed349be4610ff26acb840))
* avoid empty output files when downloads fail before streaming ([#51](https://github.com/knowttl/beyondtrust-axi/issues/51)) ([4c0809a](https://github.com/knowttl/beyondtrust-axi/commit/4c0809a444cbd48c577d4b64ef0785a73b095931))
* correct audit activity reads and error guidance ([#52](https://github.com/knowttl/beyondtrust-axi/issues/52)) ([0795b26](https://github.com/knowttl/beyondtrust-axi/commit/0795b26194ec1eb47fd235340438f9596ff643a1))
* correct write previews and confirmation formatting ([#57](https://github.com/knowttl/beyondtrust-axi/issues/57)) ([01cd160](https://github.com/knowttl/beyondtrust-axi/commit/01cd1609c5c3a4ba0ebb8c126576e6801ed3fad1))
* handle live event search pagination envelopes ([#60](https://github.com/knowttl/beyondtrust-axi/issues/60)) ([835f89d](https://github.com/knowttl/beyondtrust-axi/commit/835f89db42b1f74b58e2ca76dbd4c1d49f4798a6))
* provide actionable API error messages and recovery guidance ([#62](https://github.com/knowttl/beyondtrust-axi/issues/62)) ([b86a3e7](https://github.com/knowttl/beyondtrust-axi/commit/b86a3e766cbfe24ea2cf4dd06be2d90dce8cc154))
* select row columns with --fields and focus usage errors ([#61](https://github.com/knowttl/beyondtrust-axi/issues/61)) ([375f8a7](https://github.com/knowttl/beyondtrust-axi/commit/375f8a7d291470428c18e68f0303462bd229c182))
* sort event list results and correct timestamp guidance ([#50](https://github.com/knowttl/beyondtrust-axi/issues/50)) ([fb22166](https://github.com/knowttl/beyondtrust-axi/commit/fb22166d5d4cc31cf030cf61ce295b162a116eb5))
* validate group clear-policy against live response fields ([#56](https://github.com/knowttl/beyondtrust-axi/issues/56)) ([ad9cb98](https://github.com/knowttl/beyondtrust-axi/commit/ad9cb98922befd2b65fd14a665853ad62182c841))

## [0.1.6](https://github.com/knowttl/beyondtrust-axi/compare/v0.1.5...v0.1.6) (2026-10-31)


### Bug Fixes

* describe Codex hooks setting without a hostname token ([#34](https://github.com/knowttl/beyondtrust-axi/issues/34)) ([438efc6](https://github.com/knowttl/beyondtrust-axi/commit/438efc62e0f4230ea02d920e842e13c2fa6668a6))

## [0.1.5](https://github.com/knowttl/beyondtrust-axi/compare/v0.1.4...v0.1.5) (2026-10-31)


### Features

* add bounded live home summaries and agent hook setup ([#33](https://github.com/knowttl/beyondtrust-axi/issues/33)) ([633b1e5](https://github.com/knowttl/beyondtrust-axi/commit/633b1e56eddde4650c7b8a79c4eb1409e983877f))


### Bug Fixes

* accept live paging metadata and unknown read enum values ([#31](https://github.com/knowttl/beyondtrust-axi/issues/31)) ([6dc7da3](https://github.com/knowttl/beyondtrust-axi/commit/6dc7da3277ef301f34f6dab28a8685347ec2f1e8))

## [0.1.4](https://github.com/knowttl/beyondtrust-axi/compare/v0.1.3...v0.1.4) (2026-10-29)


### Bug Fixes

* handle PM Cloud response differences and event read failures ([#27](https://github.com/knowttl/beyondtrust-axi/issues/27)) ([e472ca9](https://github.com/knowttl/beyondtrust-axi/commit/e472ca98d44959e889c48d11c23759a3bf0fc381))
* improve API and token response diagnostics ([#24](https://github.com/knowttl/beyondtrust-axi/issues/24)) ([b257773](https://github.com/knowttl/beyondtrust-axi/commit/b2577731963b1185b08303dae3d5a32e5f64186c))

## [0.1.3](https://github.com/knowttl/beyondtrust-axi/compare/v0.1.2...v0.1.3) (2026-10-29)


### Bug Fixes

* clarify credential form labels and host guidance ([#23](https://github.com/knowttl/beyondtrust-axi/issues/23)) ([3f4b418](https://github.com/knowttl/beyondtrust-axi/commit/3f4b418d33ea948138b05d971bba3825f2d06e23))
* redact data-shaped keys in response diagnostics ([#21](https://github.com/knowttl/beyondtrust-axi/issues/21)) ([8e76bc5](https://github.com/knowttl/beyondtrust-axi/commit/8e76bc54f5dca0ed1ee736c75cf58b9a4752d311))

## [0.1.2](https://github.com/knowttl/beyondtrust-axi/compare/v0.1.1...v0.1.2) (2026-10-29)


### Bug Fixes

* include redacted diagnostics for API schema failures ([#19](https://github.com/knowttl/beyondtrust-axi/issues/19)) ([da3451b](https://github.com/knowttl/beyondtrust-axi/commit/da3451bf08cedce443721adb524e16979d1f107b))

## [0.1.1](https://github.com/knowttl/beyondtrust-axi/compare/v0.1.0...v0.1.1) (2026-10-29)


### Bug Fixes

* **auth:** request the urn:management:api scope ([#14](https://github.com/knowttl/beyondtrust-axi/issues/14)) ([bf9689a](https://github.com/knowttl/beyondtrust-axi/commit/bf9689a65789e8d41e1d0d016f9f289332995b42))
* unblock patch releases after 0.1.0 ([#16](https://github.com/knowttl/beyondtrust-axi/issues/16)) ([1ff4437](https://github.com/knowttl/beyondtrust-axi/commit/1ff4437ac293c716e590a6b51649c8a8a3a26f79))

## 0.1.0 (2026-10-29)


### Features

* add authenticated PM Cloud diagnostics and task reads ([#2](https://github.com/knowttl/beyondtrust-axi/issues/2)) ([f52fc59](https://github.com/knowttl/beyondtrust-axi/commit/f52fc59fdbec0764a3da3e7697756ea3f2017059))
* add B4 identity and SCIM read commands ([#4](https://github.com/knowttl/beyondtrust-axi/issues/4)) ([b2d0fc7](https://github.com/knowttl/beyondtrust-axi/commit/b2d0fc751e5ca3673948cd53d218696a317d08ec))
* add bounded computer, group and policy reads ([#3](https://github.com/knowttl/beyondtrust-axi/issues/3)) ([c32bcdb](https://github.com/knowttl/beyondtrust-axi/commit/c32bcdb3f2b7d1a3fc582c98420147fbe2b739eb))
* add event, audit and JIT request reads ([#5](https://github.com/knowttl/beyondtrust-axi/issues/5)) ([880c859](https://github.com/knowttl/beyondtrust-axi/commit/880c859e5074d20119e70c344be77474c07f0e39))
* add gated computer write commands ([#7](https://github.com/knowttl/beyondtrust-axi/issues/7)) ([21d5720](https://github.com/knowttl/beyondtrust-axi/commit/21d5720b5f245f937e07b119716ec32df8dbe7f2))
* add guarded deletes and prepare 0.1.0 release ([#12](https://github.com/knowttl/beyondtrust-axi/issues/12)) ([c737dca](https://github.com/knowttl/beyondtrust-axi/commit/c737dca34db5a169d89a455eb857da988e62e80e))
* add guarded downloads for BeyondTrust PM Cloud ([#6](https://github.com/knowttl/beyondtrust-axi/issues/6)) ([9b4bfad](https://github.com/knowttl/beyondtrust-axi/commit/9b4bfad261b12b93079715f0db7c47be80fa4051))
* add guarded group management commands ([#8](https://github.com/knowttl/beyondtrust-axi/issues/8)) ([7db9968](https://github.com/knowttl/beyondtrust-axi/commit/7db996812f30ff14950280592693e09c950b6520))
* add guarded policy write commands ([#9](https://github.com/knowttl/beyondtrust-axi/issues/9)) ([1d0dab4](https://github.com/knowttl/beyondtrust-axi/commit/1d0dab400183884271562676458418f175c8798d))
* add guarded user, domain and SCIM writes ([#10](https://github.com/knowttl/beyondtrust-axi/issues/10)) ([fb9257c](https://github.com/knowttl/beyondtrust-axi/commit/fb9257c722d63b7115885acdda5648deed5de4a5))
* add JIT and integration write commands ([#11](https://github.com/knowttl/beyondtrust-axi/issues/11)) ([c7b12e1](https://github.com/knowttl/beyondtrust-axi/commit/c7b12e181dbe3631e02b6740c32d5ca5d5775502))
* scaffold BeyondTrust PM Cloud AXI CLI ([#1](https://github.com/knowttl/beyondtrust-axi/issues/1)) ([c1fbb1b](https://github.com/knowttl/beyondtrust-axi/commit/c1fbb1bfa131fbf6ac40a6fadccb6f76b5724970))
