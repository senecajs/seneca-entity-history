/* Copyright (c) 2020 voxgig and other contributors, MIT License */
'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')

const PluginValidator = require('seneca-plugin-validator')
const Seneca = require('seneca')
const SenecaMsgTest = require('seneca-msg-test')

const Plugin = require('../')

test('validate', PluginValidator(Plugin, module))

test('plugin-load', async () => {
  return await seneca_instance(null, null).ready()
})

test('happy', async () => {
  var seneca = seneca_instance(null, {
    // Apply history to these ents.
    ents: ['base:zed'],

    // built-ins to create version entry fields
    build_who: (prev, fields, ent, msg, meta) => ({
      name: meta.custom.name,
    }),
    build_what: (prev, fields, ent, msg, meta) => ({
      title: ent.x,
    }),
  })

  await seneca.ready()

  // Save a new entity.

  let b01 = await seneca
    .entity('zed/bar', { id$: 'b01', x: 1, y: 'Y1', rtag: 'r01' })
    .save$()

  // History saving is parallel, so wait for it to complete.

  await seneca.ready()

  // Entity history stored in sys/entver.

  let hl0 = await seneca.post('sys:entity,rig:history,entity:history', {
    ent: b01,
  })
  assert.equal(hl0.ok, true)
  assert.equal(hl0.items.length, 1)
  has_fields(hl0.items[0], {
    ent_id: b01.id,
    base: 'zed',
    name: 'bar',
    fields: ['x', 'y', 'rtag', 'id'],
    changed: [],
    ent_rtag: 'r01',
    prev_rtag: '',
    who: { name: 'alice' },
    what: { title: 1 },
  })

  // Make a change.

  b01.x = 2
  b01.rtag = 'r02'
  await b01.save$()

  await seneca.ready()
  let hl1 = await seneca.post('sys:entity,rig:history,entity:history', {
    ent: b01,
  })

  // History now includes changes.

  assert.equal(hl1.ok, true)
  assert.equal(hl1.items.length, 2)
  assert.ok(hl1.items[0].when > hl1.items[1].when) // reverse time order
  has_fields(hl1.items[0], {
    ent_id: b01.id,
    base: 'zed',
    name: 'bar',
    fields: ['x', 'y', 'rtag', 'id'],
    changed: ['x', 'rtag'],
    prev_rtag: 'r01',
    ent_rtag: 'r02',
  })
  has_fields(hl1.items[1], {
    ent_id: b01.id,
    base: 'zed',
    name: 'bar',
    fields: ['x', 'y', 'rtag', 'id'],
    changed: [],
    ent_rtag: 'r01',
    prev_rtag: '',
  })

  let v0 = hl1.items[1]

  // Restore the initial version.

  let res0 = await seneca.post('sys:entity,rig:history,entity:restore', {
    ent: {
      ent_id: v0.ent_id,
      ver_id: v0.id,
      base: 'zed',
      name: 'bar',
    },
  })

  assert.equal(res0.ok, true)
  has_fields(res0.item, {
    x: 1,
    y: 'Y1',
    rtag: 'r01',
  })

  // Load normally to verify we're back to initial version.

  let b01r = await seneca.entity('zed/bar').load$(b01.id)
  has_fields(b01r, { x: 1, y: 'Y1', rtag: 'r01' })

  // History now contains a new entry (by design).

  await seneca.ready()
  let hl2 = await seneca.post('sys:entity,rig:history,entity:history', {
    ent: b01,
    data: true,
  })
  assert.equal(hl2.items.length, 3)
  has_fields(hl2.items[0], {
    ent_rtag: 'r01',
    prev_rtag: 'r02',
    fields: ['x', 'y', 'rtag', 'id'],
    changed: ['x', 'rtag'],
    base: 'zed',
    name: 'bar',
    is_restore: true,
  })
})

test('messages', async () => {
  var seneca = await seneca_instance(null, {
    wait: true,
    ents: ['base:zed'],
  })

  var msgtest = SenecaMsgTest(seneca, require('./test-msgs.js'))
  await msgtest()
})

test('options', async () => {
  async function options(given) {
    var seneca = seneca_instance(null, given)
    await seneca.ready()
    return seneca.find_plugin('entity-history').options
  }

  var { errors, ...defaults } = await options()
  assert.deepEqual(defaults, { ents: [], wait: false })

  var build_who = () => ({ who: 1 })
  var build_what = () => ({ what: 1 })
  var full = {
    ents: ['base:zed', 'name:foo'],
    build_who,
    build_what,
    wait: true,
  }
  assert.deepEqual(pick(await options(full), full), full)

  // null was the default of build_who, so it is still accepted
  var none = { build_who: null, build_what: null }
  assert.deepEqual(pick(await options(none), none), none)
})

test('invalid-options', async () => {
  for (var given of [
    { build_who: 'alice' },
    { build_what: 1 },
    { ents: 'base:zed' },
    { wait: 'yes' },
    { not_an_option: true },
  ]) {
    var errs = []
    var seneca = Seneca({ legacy: false, debug: { undead: true } })
      .test((err) => errs.push(err), 'silent')
      .use('@seneca/entity')
      .use(Plugin, given)
    await seneca.ready()

    assert.deepEqual(
      errs.map((err) => err.code),
      ['invalid_plugin_option'],
      JSON.stringify(given),
    )
  }
})

test('build-one-only', async () => {
  // Each of build_who and build_what works without the other.
  for (var [given, expected] of [
    [{}, { who: {}, what: {} }],
    [
      { build_who: (prev, fields, ent, msg, meta) => meta.custom },
      { who: { name: 'alice' }, what: {} },
    ],
    [{ build_what: () => ({ t: 1 }) }, { who: {}, what: { t: 1 } }],
  ]) {
    var seneca = seneca_instance(null, {
      ents: ['name:zed'],
      wait: true,
      ...given,
    })
    await seneca.ready()

    var ent = await seneca.entity('zed', { x: 1 }).save$()
    var out = await seneca.post('sys:entity,rig:history,entity:history', {
      ent,
    })
    assert.equal(out.items.length, 1)
    has_fields(out.items[0], expected)
  }
})

test('tracked-ents', async () => {
  // Saves of sys/entver are never tracked, as they are the history.
  var seneca = seneca_instance(null, {
    ents: ['base:zed', 'base:sys'],
    wait: true,
  })
  await seneca.ready()

  await seneca.entity('zed/bar', { x: 1 }).save$()
  await seneca.entity('foo/bar', { x: 2 }).save$()

  var vers = await seneca.entity('sys/entver').list$({ is_finder: false })
  assert.deepEqual(
    vers.map((ver) => [ver.base, ver.name, ver.d.x]),
    [['zed', 'bar', 1]],
  )
})

test('prior', async () => {
  // The store receives the save message as it was sent, and the custom meta data.
  var saves = []
  var seneca = Seneca({ legacy: false })
    .test()
    .use('@seneca/entity')
    .use(function spy() {
      this.message('sys:entity,cmd:save,base:zed', async function (msg, meta) {
        saves.push({
          keys: Object.keys(msg).filter((k) => !k.endsWith('$')),
          custom: meta.custom,
        })
        return this.prior(msg)
      })
    })
    .use(Plugin, { ents: ['base:zed'], wait: true })
    .delegate(null, { custom: { name: 'alice' } })
  await seneca.ready()

  await seneca.entity('zed/bar', { x: 1 }).save$()

  assert.equal(saves.length, 1)
  assert.deepEqual(saves[0].keys.sort(), [
    'base',
    'cmd',
    'ent',
    'name',
    'q',
    'sys',
    'zone',
  ])
  assert.equal(saves[0].custom.name, 'alice')
})

test('history-error', async () => {
  // The history of an entity cannot be saved.
  async function instance(wait) {
    var logs = []
    var seneca = Seneca({
      legacy: false,
      debug: { undead: true },
      logger: (entry) => logs.push(entry),
    })
      .use('@seneca/entity')
      .use(Plugin, { ents: ['base:zed'], wait })
      .message('sys:entity,cmd:save,base:sys,name:entver', async function () {
        this.fail('entver-save-failed')
      })
    await seneca.ready()
    return { seneca, logs }
  }

  // The save fails when it waits for the history.
  var { seneca } = await instance(true)
  await assert.rejects(seneca.entity('zed/bar', { x: 1 }).save$(), {
    code: 'entver-save-failed',
  })

  // The save works when it does not, and the error is logged.
  var { seneca, logs } = await instance(false)
  var ent = await seneca.entity('zed/bar', { x: 1 }).save$()
  assert.equal(ent.x, 1)
  await seneca.ready()
  await new Promise((resolve) => setImmediate(resolve))

  var errlogs = logs.filter((entry) => entry.data?.includes('history-error'))
  assert.equal(errlogs.length, 1)
  assert.equal(errlogs[0].level_name, 'error')
  assert.equal(errlogs[0].data[1], '-/zed/bar')
  assert.equal(errlogs[0].data[2].code, 'entver-save-failed')
})

test('diff-entity-not-found', async () => {
  var seneca = seneca_instance(
    { debug: { undead: true } },
    { ents: ['name:zed'] },
  )
  seneca.quiet()
  await seneca.ready()

  await assert.rejects(
    seneca.post('sys:entity,rig:history,entity:history', {
      ent: { id: 'z01', name: 'zed' },
      diff: { ver_id: 'not-a-version' },
    }),
    { code: 'diff-entity-not-found' },
  )
})

function seneca_instance(config, plugin_options) {
  return Seneca(config, { legacy: false })
    .test()
    .use('@seneca/entity')
    .use(Plugin, plugin_options)
    .delegate(null, { custom: { name: 'alice' } })
}

// Each expected field is present in actual, with a strictly equal value.
function has_fields(actual, expected) {
  for (const name of Object.keys(expected)) {
    assert.deepEqual(actual[name], expected[name], name)
  }
}

function pick(object, like) {
  return Object.fromEntries(
    Object.keys(like).map((name) => [name, object[name]]),
  )
}
