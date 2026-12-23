#!/usr/bin/env bash
# Installs ffmpeg and fonts on a GitHub runner from a cached folder of packages; the slow Ubuntu mirror is only used when the cache is empty.
set -u; D="$HOME/debs"; P="ffmpeg fonts-noto-core fonts-noto-extra fonts-noto-color-emoji"; mkdir -p "$D/partial"
ready() { command -v ffmpeg > /dev/null && fc-list | grep -qi "NotoColorEmoji" && fc-list | grep -qi "NotoSans-Black"; }
ls "$D"/*.deb > /dev/null 2>&1 && sudo timeout 150 dpkg -i "$D"/*.deb > /dev/null 2>&1; ready && { echo "installed from cache"; exit 0; }
for i in 1 2 3 4 5; do
  # A stuck mirror gives no bytes: fail fast, switch mirror, and keep what was already downloaded.
  [ "$i" -gt 1 ] && sudo sed -i 's#http://azure.archive.ubuntu.com#http://archive.ubuntu.com#g' /etc/apt/sources.list /etc/apt/sources.list.d/* /etc/apt/apt-mirrors.txt 2> /dev/null
  O="-o Acquire::http::Timeout=15 -o Acquire::https::Timeout=15 -o Acquire::Retries=2"
  sudo timeout 60 apt-get $O update -qq; sudo timeout 150 apt-get $O -o Dir::Cache::archives="$D" install -y -qq -d --no-install-recommends $P > /dev/null && break; echo "slow mirror, retry $i"
done
sudo timeout 200 dpkg -i "$D"/*.deb > /dev/null; sudo rm -rf "$D/partial" "$D/lock"; sudo chown -R "$USER" "$D"; ready || { echo "fonts or ffmpeg missing"; exit 1; }; echo "installed from mirror"
