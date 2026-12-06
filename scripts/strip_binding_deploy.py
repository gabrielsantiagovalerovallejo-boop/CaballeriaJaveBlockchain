#!/usr/bin/env python3
"""Replace generated generic deploy helper with the KYC-aware CLI-only guard."""

from __future__ import annotations

import sys
from pathlib import Path

DEPLOY_STUB = '''  /** Deployment is intentionally routed through scripts/deploy.sh so the
   * KYC registry and foundation account are validated and bound at creation.
   * @deprecated Use the repository deployment helper; this method always throws.
   */
  static async deploy<T = Client>(
    _args: {
      admins: Array<string>;
      token: string;
      token_symbol: string;
      kyc_registry: string;
      foundation_subject: string;
    },
    _options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        wasmHash: Buffer | string;
        salt?: Buffer | Uint8Array;
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    throw new Error("Deploy through scripts/deploy.sh with a verified KYC registry and foundation subject.");
  }
'''


def strip_deploy_helper(path: Path) -> None:
    text = path.read_text(encoding="utf-8")
    if "kyc_registry: string" in text and "Deploy through scripts/deploy.sh with a verified KYC registry and foundation subject." in text:
        return
    start = text.find("  static async deploy<")
    if start != -1:
        end = text.find("  constructor(public readonly options", start)
        if end == -1:
            raise SystemExit(f"{path}: found Client.deploy but not the Client constructor")
        generated_deploy = text[start:end]
        if "kyc_registry" not in generated_deploy or "foundation_subject" not in generated_deploy:
            raise SystemExit(f"{path}: generated constructor is missing mandatory KYC gate arguments")
        text = text[:start] + DEPLOY_STUB + text[end:]
    elif "kyc_registry: string" in text and "Deploy through scripts/deploy.sh" in text:
        return
    else:
        raise SystemExit(f"{path}: generated Client.deploy helper is missing")
    path.write_text(text, encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    if len(args) != 1:
        print("Usage: strip_binding_deploy.py <typescript-index.ts>", file=sys.stderr)
        return 2
    strip_deploy_helper(Path(args[0]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
