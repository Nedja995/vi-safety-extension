#!/usr/bin/env bash
set -euo pipefail

MALWARE_URL="https://raw.githubusercontent.com/Tempest-Solutions-Company/pihole_blocklists/main/malware.txt"
PHISHING_URL="https://raw.githubusercontent.com/phishdestroy/destroylist/main/list.json"

check_domain() {
    local label="$1"
    local domain="$2"

    if [[ "$domain" =~ ^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$ ]]; then
        if dig +short +time=2 +tries=1 "$domain" | grep -qE '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$'; then
            echo "${label}: ${domain}"
            return 0
        fi
    fi
    return 1
}

# 1. Check Malware List (Plain Text)
while IFS= read -r domain; do
    if check_domain "Malware" "$domain"; then
        break
    fi
done < <(curl -fsSL "$MALWARE_URL" | grep -vE '^(#|$)' | head -n 100)

# 2. Check Phishing List (JSON Array)
while IFS= read -r domain; do
    if check_domain "Phishing" "$domain"; then
        break
    fi
done < <(curl -fsSL "$PHISHING_URL" | python3 -c "import sys, json; print('\n'.join(json.load(sys.stdin)[:100]))")
