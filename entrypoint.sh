#!/bin/sh
set -e

replace_var() {
    var_name="$1"
    placeholder="$2"
    value=$(printenv "$var_name" || true)

    if [ -z "$value" ]; then
        replacement=null
    else
        escaped=$(printf '%s' "$value" | sed 's/\\/\\\\/g; s/"/\\"/g; s/&/\\&/g; s/|/\\|/g')
        replacement="\"${escaped}\""
    fi

    sed -i "s|\"__${placeholder}__\"|${replacement}|g" /usr/share/nginx/html/env-config.js
}

replace_var API_PORT API_PORT
replace_var API_PROTOCOL API_PROTOCOL
replace_var API_HOST API_HOST

exec "$@"
