# Included by the server blocks for http://nixsoftech.in, http(s)://www and
# the retired new. host (default.conf). Not a .conf file, so nginx.conf's
# conf.d/*.conf doesn't load it on its own.
#
# Sends every request to its final https://nixsoftech.in address in ONE hop,
# old addresses included: http://www.nixsoftech.in/about-us/ goes straight to
# https://nixsoftech.in/about, not via https://nixsoftech.in/about-us/.
# The old-address rules live only in the app's nginx.conf, so the request is
# passed to the app with X-Nix-Canonical-Redirect set:
#   - an old address: the app returns its usual redirect (a relative
#     Location such as /about), made absolute below;
#   - anything else: the app returns a 301 to the same path on
#     https://nixsoftech.in (the rule at the end of its redirects).
# The app never serves a page for these requests.

limit_req_status 429;

location / {
    limit_req zone=general burst=50 nodelay;

    set $react_app     http://app:80;
    proxy_pass         $react_app;
    proxy_http_version 1.1;
    # The canonical host, so the app's absolute targets (https://blog.$host/…)
    # name blog.nixsoftech.in, not blog.www.nixsoftech.in.
    proxy_set_header   Host                     nixsoftech.in;
    proxy_set_header   X-Nix-Canonical-Redirect 1;
    proxy_set_header   Connection               "";
    proxy_redirect     ~^/(.*)$ https://nixsoftech.in/$1;

    # If the app can't be reached, still redirect (the old behaviour).
    proxy_intercept_errors on;
    error_page 502 503 504 = @canonical;
}

location @canonical {
    return 301 https://nixsoftech.in$request_uri;
}
