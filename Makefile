PYTHON ?= python3

.PHONY: all ci fmt fmt-check lint test test-python test-kyc test-examples test-typescript check-manifests check-docs check-toolchain check-schemas check-errors check-events check-storage check-charts check-kyc check-ttl check-workspace check-bindings check-hygiene check-all build bindings deploy deploy-kyc clean

all: fmt-check lint test build

# Full local quality gate; install requirements-kyc.txt and Node dependencies first.
ci: fmt-check lint test check-all test-examples test-typescript build

fmt:
	cargo fmt --all

fmt-check:
	cargo fmt --all -- --check

lint: fmt-check
	cargo clippy --locked --workspace --all-targets -- -D warnings

test:
	cargo test --locked --workspace
	$(MAKE) test-python

test-python:
	$(PYTHON) -B -m unittest discover -s tests -p 'test_*.py' -v

test-kyc:
	cargo test --locked -p kyc-registry
	$(PYTHON) -B -m unittest discover -s tests -p 'test_*.py'

test-examples:
	npm --prefix examples test

test-typescript:
	npm --prefix bindings/typescript/budget-treasury install --no-package-lock --ignore-scripts
	npm --prefix bindings/typescript/budget-treasury run build

check-manifests:
	$(PYTHON) -B scripts/validate_manifests.py

check-docs:
	$(PYTHON) -B scripts/check_docs_links.py

check-toolchain:
	$(PYTHON) -B scripts/check_toolchain_sync.py

check-schemas:
	$(PYTHON) -B scripts/check_schemas.py

check-errors:
	$(PYTHON) -B scripts/check_error_codes.py

check-events:
	$(PYTHON) -B scripts/check_events_spec.py

check-storage:
	$(PYTHON) -B scripts/check_storage_keys.py

check-charts:
	$(PYTHON) -B scripts/check_charts_spec.py

check-kyc:
	$(PYTHON) -B scripts/check_kyc_spec.py

check-ttl:
	$(PYTHON) -B scripts/check_ttl_spec.py

check-workspace:
	$(PYTHON) -B scripts/check_cargo_workspace.py

check-bindings:
	BINDINGS_CHECK=1 ./scripts/generate-bindings.sh
	$(PYTHON) -B scripts/check_typescript_binding_api.py target/bindings-check/budget-treasury/src/index.ts bindings/typescript/budget-treasury/src/index.ts

check-hygiene:
	$(PYTHON) -B scripts/check_scripts_hygiene.py

check-all: check-manifests check-docs check-toolchain check-schemas check-errors check-events check-storage check-charts check-kyc check-ttl check-workspace check-bindings check-hygiene

build:
	./scripts/build.sh

bindings: build
	SKIP_BINDING_BUILD=1 ./scripts/generate-bindings.sh

# Usage:
#   make deploy NETWORK=testnet DEPLOY_ARGS="--source <id> --admin <G...> --admin <G...> --token <C...> --symbol USDC --foundation <G...>"
deploy:
	@test -n "$(NETWORK)" || (echo "Set NETWORK=testnet|mainnet" >&2; exit 1)
	./scripts/deploy.sh $(NETWORK) $(DEPLOY_ARGS)

# Verified release: make deploy-kyc NETWORK=testnet DEPLOY_ARGS="--source kyc-verifier --verifier <G...> --wasm dist/kyc_registry_vX.Y.Z.wasm --release vX.Y.Z"
# Local development builds are allowed but are recorded with build_verified=false.
deploy-kyc:
	@test -n "$(NETWORK)" || (echo "Set NETWORK=testnet|mainnet" >&2; exit 1)
	./scripts/deploy-kyc-registry.sh $(NETWORK) $(DEPLOY_ARGS)

clean:
	cargo clean
