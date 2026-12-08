UUID := lull@krisnemeth.github.io
VERSION := $(shell sed -n 's/.*"version-name": "\(.*\)".*/\1/p' $(UUID)/metadata.json)

.PHONY: test zip preview clean

# Engine tests, syntax checks for every module, and the settings schema.
test:
	node tools/test.mjs
	@for f in $(UUID)/*.js; do node --input-type=module --check < $$f || exit 1; done; echo "syntax ok"
	glib-compile-schemas --strict --dry-run $(UUID)/schemas && echo "schema ok"

# The zip GNOME installs (gnome-extensions install …), attached to each release.
# Its schema comes compiled, as gnome-extensions pack does it, so the zip
# works however it's installed, and Lull's updater installs it as is.
zip: test
	@mkdir -p dist
	rm -rf dist/$(UUID).shell-extension.zip dist/stage
	cp -R $(UUID) dist/stage
	glib-compile-schemas dist/stage/schemas
	cd dist/stage && zip -qr ../$(UUID).shell-extension.zip .
	rm -rf dist/stage
	@echo "dist/$(UUID).shell-extension.zip ($(VERSION))"

# Every style in the browser, from the extension's own shaders.
preview:
	@echo "http://127.0.0.1:3200/tools/preview.html"
	python3 -m http.server 3200 --bind 127.0.0.1

clean:
	rm -rf dist
