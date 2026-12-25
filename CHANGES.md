# Changes

## 0.8.0 2026-12-25

First entry of this change log. Earlier versions are on npm and in the git
history.

* Seneca 4: the peer dependency is `seneca` `^4.0.0`. Seneca 3 users stay on
  `@seneca/entity-history@0.7`. The plugin declared no peer dependencies
  before.
* The peer dependency `@seneca/entity` `^29.0.0` is new. Load the entity
  plugin by its full name, and before this plugin:
  `seneca.use('@seneca/entity').use('@seneca/entity-history')`. Do not load
  `promisify`: Seneca 4 has promises built in.
* Node.js 24 or later (`engines.node` `>=24`).
* Seneca 4 checks the plugin options against the declared defaults and stops
  with `invalid_plugin_option` for an option that they do not name. All
  options are now declared, among them `build_what`, which was not. `ents`
  has to be an array, `wait` a boolean, and `build_who` and `build_what` each
  a function, `null` or absent.
* The save message is `sys:entity,cmd:save` (was `role:entity,cmd:save`), as
  `@seneca/entity` sends it. Messages sent with `role:entity,cmd:save` are
  tracked as before.
* Seneca 4 message patterns keep the type of a value, so an entry of `ents`
  such as `name:2024` no longer matches an entity with that name. Write
  `name:"2024"`.
* Fixed: `build_what` was called only when `build_who` was set, and a
  `build_who` without a `build_what` made every save fail. Each now works
  without the other.
* Fixed: with `wait` off, an error while the version was stored became an
  unhandled rejection, which stops a Node.js process. It is now logged at
  level error as `history-error`.
* Fixed: the meta data of the save message (`id`, `tx`, `pattern` and others)
  was copied into the message that the entity store receives.
* The package lists the `files` that it ships: the build output, its
  TypeScript source, and this file. The tests and coverage reports are no
  longer in the package.
* The unused files `dist/lib/cmd_save_msg.js` and
  `dist/lib/make_cmd_save_msg_history.js`, which have no source, are removed.
* The tests run on the Node.js test runner (`node:test`) with
  `node:assert/strict` and keep the 90% line coverage threshold. `@hapi/lab`,
  `@hapi/code`, `lab-transform-typescript`, `seneca-mongo-store`,
  `seneca-promisify` and `package-lock.json` are removed. The repository has
  an `.nvmrc` that selects Node.js 24.
