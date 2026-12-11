# Deploy only changed services in a monorepo

This disposable Compose project has two public endpoints. They serve synthetic version markers only. Do not add secret files to this source tree or point the drill at an existing project.

From an extracted copy, follow the guide. Start with separate Docker build contexts. Change only `frontend/revision.txt`. Then run `bash use-shared-context.sh` to move both services to the repository-root build context. Establish a new baseline before changing `shared/version.txt`.

Delete the exact disposable services and project once finished.
