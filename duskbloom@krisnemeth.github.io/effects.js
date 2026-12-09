// The shader effects that draw each style, one GObject class per shader:
// Shell.GLSLEffect builds its pipeline once per class, so a style can't
// share a class with another.

import Cogl from 'gi://Cogl';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';

// The body of the fragment snippet. It maps the actor's texture
// coordinates to the pattern's canvas (y up) and to device pixels, then
// calls the style's duskbloom_main(). tools/preview.html reads this string, so
// the browser preview runs exactly what GNOME does.
const SNIPPET = `
  vec2 duskbloom_st = cogl_tex_coord_in[0].st;
  vec2 duskbloom_frag = vec2(duskbloom_st.x, 1.0 - duskbloom_st.y) * duskbloom_size + duskbloom_offset;
  vec2 duskbloom_px = duskbloom_st * duskbloom_size * duskbloom_scale;
  cogl_color_out = vec4(duskbloom_main(duskbloom_frag, duskbloom_px), 1.0);
`;

// GNOME 48 moved the hook enum from Cogl to Shell.
const FRAGMENT_HOOK = Shell.SnippetHook?.FRAGMENT ?? Cogl.SnippetHook.FRAGMENT;

const classes = new Map();

function readShader(dir, name) {
    const [, bytes] = dir.get_child('shaders').get_child(`${name}.glsl`).load_contents(null);
    return new TextDecoder().decode(bytes);
}

/** The effect class for a shader ('grainient', 'aurora', …). Classes are
 * registered once and kept for the life of the shell, since a GType can't
 * be registered twice. */
export function effectClass(dir, shader) {
    let klass = classes.get(shader);
    if (klass)
        return klass;

    const declarations = `${readShader(dir, 'common')}\n${readShader(dir, shader)}`;
    klass = GObject.registerClass({
        GTypeName: `DuskbloomEffect_${shader.replace(/\W/g, '_')}`,
    }, class extends Shell.GLSLEffect {
        vfunc_build_pipeline() {
            this.add_glsl_snippet(FRAGMENT_HOOK, declarations, SNIPPET, false);
        }

        /** Sets uniforms from engine.uniforms(): name → array of 1–3 floats. */
        setUniforms(uniforms) {
            this._locations ??= new Map();
            for (const [name, value] of Object.entries(uniforms)) {
                let location = this._locations.get(name);
                if (location === undefined) {
                    location = this.get_uniform_location(name);
                    this._locations.set(name, location);
                }
                // -1: the compiler dropped a uniform this style doesn't use.
                if (location >= 0)
                    this.set_uniform_float(location, value.length, value);
            }
        }
    });
    classes.set(shader, klass);
    return klass;
}
