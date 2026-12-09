UUID := duskbloom@krisnemeth.github.io
LULL := lull@krisnemeth.github.io
VERSION := $(shell sed -n 's/.*"version-name": "\(.*\)".*/\1/p' $(UUID)/metadata.json)

.PHONY: test zip preview clean

# Engine tests, syntax checks for every module, and the settings schema.
test:
	node tools/test.mjs
	@for f in $(UUID)/*.js; do node --input-type=module --check < $$f || exit 1; done; node --input-type=module --check < bridge/extension.js; echo "syntax ok"
	glib-compile-schemas --strict --dry-run $(UUID)/schemas && echo "schema ok"

# The zip GNOME installs (gnome-extensions install …), attached to each release.
# Its schema comes compiled, as gnome-extensions pack does it, so the zip
# works however it's installed, and Duskbloom's updater installs it as is.
#
# Also the bridge for Lull, as Duskbloom was called until 1.3.0: Lull's
# updater only installs lull@…, so the bridge has Lull's UUID, metadata and
# schema, with Duskbloom inside. See bridge/extension.js.
zip: test
	@mkdir -p dist
	rm -rf dist/$(UUID).shell-extension.zip dist/$(LULL).shell-extension.zip dist/stage dist/bridge
	cp -R $(UUID) dist/stage
	glib-compile-schemas dist/stage/schemas
	cd dist/stage && zip -qr ../$(UUID).shell-extension.zip .
	mkdir -p dist/bridge/schemas
	cp bridge/extension.js dist/bridge/
	sed -e 's/"uuid": "$(UUID)"/"uuid": "$(LULL)"/' -e 's/"name": "Duskbloom"/"name": "Lull"/' \
	    -e 's/extensions\.duskbloom/extensions.lull/' \
	    -e 's/"description": ".*"/"description": "Lull is now Duskbloom. This moves you over, settings and all, then removes itself."/' \
	    $(UUID)/metadata.json > dist/bridge/metadata.json
	sed -e 's/extensions\.duskbloom/extensions.lull/' -e 's#extensions/duskbloom/#extensions/lull/#' \
	    $(UUID)/schemas/org.gnome.shell.extensions.duskbloom.gschema.xml \
	    > dist/bridge/schemas/org.gnome.shell.extensions.lull.gschema.xml
	glib-compile-schemas --strict dist/bridge/schemas
	mv dist/stage dist/bridge/$(UUID)
	cd dist/bridge && zip -qr ../$(LULL).shell-extension.zip .
	rm -rf dist/bridge
	@echo "dist/$(UUID).shell-extension.zip ($(VERSION))"
	@echo "dist/$(LULL).shell-extension.zip (the bridge from Lull)"

# Every style in the browser, from the extension's own shaders.
preview:
	@echo "http://127.0.0.1:3200/tools/preview.html"
	python3 -m http.server 3200 --bind 127.0.0.1

clean:
	rm -rf dist
