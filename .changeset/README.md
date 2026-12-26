# Changesets

Every change that affects the published package needs a changeset. Run `npm run changeset`, pick
the bump type and describe the change for the changelog. For a release,
`npm run version-packages` turns the pending changesets into a version and changelog entries; once
that is on `main`, the release workflow publishes it.
