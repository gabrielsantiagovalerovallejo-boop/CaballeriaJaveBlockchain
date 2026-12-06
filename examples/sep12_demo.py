"""Demonstrate donor and organisation verification with fictional responses."""

import argparse
import io
import json
import sys
from http import HTTPStatus
from urllib.error import URLError
from urllib.parse import parse_qs, urlsplit

from .sep12_status import CUSTOMER_STATUS_ORDER, StatusCheckError, customer_status, format_result


class DemoResponse(io.BytesIO):
    status = HTTPStatus.OK


class DemoProvider:
    def __init__(self, unavailable=False):
        self.unavailable = unavailable

    def open(self, request, *, timeout):
        if self.unavailable:
            raise URLError("demo provider unavailable")

        query = parse_qs(urlsplit(request.full_url).query)
        customer_type, = query["type"]
        customer_id, = query["id"]
        statuses = {
            f"{customer_type}-{status.lower()}": status
            for status in (*CUSTOMER_STATUS_ORDER, "UNRECOGNIZED")
        }
        return DemoResponse(json.dumps({"status": statuses[customer_id]}).encode())


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--unavailable", action="store_true", help="Simulate a provider outage")
    args = parser.parse_args(argv)
    provider = DemoProvider(unavailable=args.unavailable)

    try:
        for role in ("donor", "organization"):
            customer_type = f"demo-{role}"
            for status in (*CUSTOMER_STATUS_ORDER, "UNRECOGNIZED"):
                result = customer_status(
                    "https://anchor.example.test/kyc", f"{customer_type}-{status.lower()}",
                    customer_type, "fictional-demo-token", opener=provider,
                )
                print(json.dumps(format_result(role, result)))
    except StatusCheckError as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
