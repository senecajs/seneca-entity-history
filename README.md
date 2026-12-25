![Seneca](http://senecajs.org/files/assets/seneca-logo.png)
> A [Seneca.js](http://senecajs.org) plugin

# @seneca/entity-history

[![npm version](https://img.shields.io/npm/v/@seneca/entity-history.svg)](https://npmjs.com/package/@seneca/entity-history)
[![build](https://github.com/senecajs/seneca-entity-history/actions/workflows/build.yml/badge.svg)](https://github.com/senecajs/seneca-entity-history/actions/workflows/build.yml)
[![Known Vulnerabilities](https://snyk.io/test/github/senecajs/seneca-entity-history/badge.svg)](https://snyk.io/test/github/senecajs/seneca-entity-history)
[![Maintainability](https://api.codeclimate.com/v1/badges/0b1990c4264d66b01c50/maintainability)](https://codeclimate.com/github/senecajs/seneca-entity-history/maintainability)
[![DeepScan grade](https://deepscan.io/api/teams/5016/projects/14231/branches/259194/badge/grade.svg)](https://deepscan.io/dashboard#view=project&tid=5016&pid=14231&bid=259194)

| ![Voxgig](https://www.voxgig.com/res/img/vgt01r.png) | This open source module is sponsored and supported by [Voxgig](https://www.voxgig.com). |
|---|---|

## Install

Version 0.8 requires Seneca 4 and `@seneca/entity` 29 (Node.js 24 or later).
Seneca 3 users stay on `@seneca/entity-history@0.7`.

```sh
npm install seneca@^4 @seneca/entity @seneca/entity-history
```

## Quick Example

Load `@seneca/entity`, and your entity store, before this plugin.

```js
const Seneca = require('seneca')

const seneca = Seneca()
  .use('@seneca/entity')
  .use('@seneca/entity-history', {
    ents: ['base:shop'], // track every entity with base `shop`
    wait: true, // save$ waits until the version is stored
  })

async function run() {
  await seneca.ready()

  const item = await seneca.entity('shop/item', { price: 1 }).save$()
  item.price = 2
  await item.save$()

  const out = await seneca.post('sys:entity,rig:history,entity:history', {
    ent: item,
  })
  console.log(out.items.map((version) => version.changed))
  // [ [ 'price' ], [] ]

  await seneca.close()
}

run()
```

## More Examples

See [test/](test/) for more usage examples.

## Motivation

Tracks history of changes to Seneca entities.

## Support

If you're using this module and need help, you can:

- Post a [github issue](https://github.com/senecajs/seneca-entity-history/issues)
- Tweet to [@senecajs](http://twitter.com/senecajs)
- Ask on the [Gitter](https://gitter.im/senecajs/seneca)

## API

### Options

* `ents` : array of strings <i><small>`[]`</small></i>. The entities to
  track, each as a message pattern of `zone`, `base` and `name`, such as
  `base:shop` or `base:shop,name:item`. No entity is tracked by default.
  Quote a value that is a number: `name:"2024"`.
* `wait` : boolean <i><small>`false`</small></i>. Reply to the save message
  only when the version is stored. Without it the version is stored in
  parallel, and an error while storing it is logged as `history-error`. To
  wait for one save only, set `custom$: { history: { wait: true } }` on the
  entity.
* `build_who` : function, optional. Returns the `who` object of the version,
  such as the user that made the change.
* `build_what` : function, optional. Returns the `what` object of the version,
  such as a description of the change.

`build_who` and `build_what` are called with the arguments `(previous,
changed, entity, msg, meta)`: the entity before the save (`null` for a new
entity), the names of the changed fields, the saved entity, and the save
message with its meta data.

Set plugin options when loading with:
```js
seneca.use('@seneca/entity-history', { name: value, ... })

```

<small>Note: <code>foo.bar</code> in the list above means 
<code>{ foo: { bar: ... } }</code></small> 

<!--END:options-->

<!--START:action-list-->

### Action Patterns

* [sys:entity,cmd:save](#-sysentitycmdsave-)
* [sys:entity,rig:history,entity:history](#-sysentityrighistoryentityhistory-)
* [sys:entity,rig:history,entity:load](#-sysentityrighistoryentityload-)
* [sys:entity,rig:history,entity:restore](#-sysentityrighistoryentityrestore-)

<!--END:action-list-->

<!--START:action-desc-->

### Action Descriptions

### &laquo; `sys:entity,cmd:save` &raquo;

Added for each entry of the `ents` option. Saves the entity, then stores the
new version in `sys/entver`.

----------
### &laquo; `sys:entity,rig:history,entity:history` &raquo;

List the versions of the entity `ent`, latest first. `size` limits the number
of versions (default 111), and `data: true` includes the entity data of each
version. With `diff: { ver_id }` the list holds that version and the later
ones, and `changed` and `fields` are the union of the fields in the list.

----------
### &laquo; `sys:entity,rig:history,entity:load` &raquo;

Load the version `ent.ver_id` of the entity `ent.ent_id`, or the current
version if there is no `ent.ver_id`.

----------
### &laquo; `sys:entity,rig:history,entity:restore` &raquo;

Save the data of the version `ent.ver_id` as the current data of the entity
`ent.ent_id`. This makes a new version.

----------

<!--END:action-desc-->

## Contributing

The [Senecajs org](https://github.com/senecajs/) encourages open participation. If you feel you can help in any way, be it with documentation, examples, extra testing, or new features please get in touch.

### Running tests

The tests run on the Node.js test runner (Node.js 24 or later).

```sh
npm install
npm run build
npm test
```

## Background

Works with [seneca-entity](https://github.com/senecajs/seneca-entity) to track entity changes.
