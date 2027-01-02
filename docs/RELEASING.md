# Fivefold release versioning

Fivefold uses Semantic Versioning (SemVer) for its product and package version.

The version format is `MAJOR.MINOR.PATCH`:

- **MAJOR**: increment when a release introduces an incompatible or breaking change.
- **MINOR**: increment when a release adds backwards-compatible functionality or a substantial user-facing feature.
- **PATCH**: increment for backwards-compatible bug fixes, small corrections, and maintenance releases that do not add a new feature.

## Current baseline

The current release baseline is **2.15.0**. Keep the `version` field in `package.json` aligned with the Fivefold product version.

## Release checklist

1. Decide whether the change is MAJOR, MINOR, or PATCH under the rules above.
2. Update the `version` field in `package.json` in the release pull request.
3. Run the full CI suite. Deployment must remain gated on successful CI.
4. After the release pull request is merged and the production deployment succeeds, create a Git tag named `v<version>` (for example, `v2.16.0`) pointing to the released commit.
5. Create a GitHub Release from that tag with concise user-facing release notes.
6. Do not increment the version for every pull request. Group changes into a release where practical, and use the smallest appropriate version increment.

## Examples

| Change | Version example |
| --- | --- |
| New backwards-compatible feature | `2.16.0` |
| Bug fix after `2.15.0` | `2.15.1` |
| Breaking change after `2.x` | `3.0.0` |

Pre-release versions may use SemVer suffixes such as `2.16.0-rc.1` when a release candidate is needed.
