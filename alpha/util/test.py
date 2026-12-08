
from urllib.parse import urlencode

import pyperclip

test_values = {
    "state": "test-state",
    "code_challenge": "abcdefghijklmnopqrstuvwxyz1234567890ABCDEFG",
    "code_challenge_method": "S256"
}

while True:
    try:
        base_url = input("\nEnter base URL: ").strip().rstrip("?&")

        if not base_url:
            continue

        separator = "&" if "?" in base_url else "?"
        url = f"{base_url}{separator}{urlencode(test_values)}"

        pyperclip.copy(url)

        print("\nCopied to clipboard!")
        print(url)

    except KeyboardInterrupt:
        print("\nExiting...")
        break
