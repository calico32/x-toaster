#!/bin/sh

humanize() {
    local bytes="${1:-0}"
    local -a units=("B" "KB" "MB" "GB" "TB" "PB" "EB" "ZB" "YB")
    local i=0
    local size="$bytes"

    while (( $(echo "$size >= 1024" | bc -l) )); do
        size=$(echo "scale=2; $size / 1024" | bc)
        ((i++))
    done

    printf "%.2f %s\n" "$size" "${units[$i]}"

}
echo ""
echo "source ... $(humanize $(wc -c < src/toaster.ts))"
echo "js ........ $(humanize $(wc -c < dist/toaster.js))"
echo "min ....... $(humanize $(wc -c < dist/toaster.min.js))"
echo "gzip ...... $(humanize $(gzip -c dist/toaster.js | wc -c))"
echo "min+gzip .. $(humanize $(gzip -c dist/toaster.min.js | wc -c))"
echo "br ........ $(humanize $(brotli -c dist/toaster.js | wc -c))"
echo "min+br .... $(humanize $(brotli -c dist/toaster.min.js | wc -c))"
