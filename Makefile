PYTHON ?= python3

.PHONY: all fmt fmt-check lint test test-kyc build bindings deploy clean

all: fmt-check lint test build

fmt:
	cargo fmt --all

fmt-check:
	cargo fmt --all -- --check

lint: fmt-check
	cargo clippy --workspace --all-targets -- -D warnings

test:
	cargo test --workspace

test-kyc:
	cargo test --locked -p kyc-registry
	$(PYTHON) -B -m unittest discover -s tests -p 'test_*.py'

build:
	./scripts/build.sh

bindings: build
	./scripts/generate-bindings.sh

# Usage: make deploy NETWORK=testnet
deploy: build
	./scripts/deploy.sh $(NETWORK)

clean:
	cargo clean
