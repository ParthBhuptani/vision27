#!/bin/sh
# Runs on Vercel: writes the real site address into the SEO tags.
set -e
[ -z "$VERCEL_PROJECT_PRODUCTION_URL" ] && exit 0
U="https://$VERCEL_PROJECT_PRODUCTION_URL"
sed -i "s|content=\"og.png\"|content=\"$U/og.png\"|" index.html
sed -i "s|<meta name=\"theme-color\"|<link rel=\"canonical\" href=\"$U/\">\n<meta property=\"og:url\" content=\"$U/\">\n<meta name=\"theme-color\"|" index.html
printf '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>%s/</loc></url></urlset>\n' "$U" > sitemap.xml
printf 'User-agent: *\nAllow: /\nSitemap: %s/sitemap.xml\n' "$U" > robots.txt
