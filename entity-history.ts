/* Copyright (c) 2020 voxgig and other contributors, MIT License */
'use strict'

// TODO: options.ents should support zone/base/name canons

import Doc from './entity-history-doc'

import { entity_history_msg } from './lib/entity_history_msg'
import { entity_restore_msg } from './lib/entity_restore_msg'
import { entity_load_msg } from './lib/entity_load_msg'
import { make_cmd_save_history_msg } from './lib/make_cmd_save_history_msg'

module.exports = entity_history
module.exports.defaults = ({ valid }: { valid: any }) => ({
  // Entities to track, as patterns of zone, base and name: 'base:foo'.
  ents: [],

  // Optional functions that generate the who and what objects of a version.
  // Called with (previous entity, changed fields, saved entity, msg, meta).
  build_who: valid.Skip(valid.Check(optional_function)),
  build_what: valid.Skip(valid.Check(optional_function)),

  // Wait for the history to save before replying to the save message.
  wait: false,
})
module.exports.errors = {}
module.exports.doc = Doc

function entity_history(options: any) {
  const seneca = this

  // TODO: this should not be necessary
  // plugin definition delegate should provide plugin options directly
  const cmd_save_history_msg = make_cmd_save_history_msg(options)

  for (let canon of options.ents) {
    let ent_save_pat = {
      ...seneca.util.Jsonic(canon),
      ...{ sys: 'entity', cmd: 'save' },
    }
    seneca.message(ent_save_pat, cmd_save_history_msg)
  }

  seneca
    .fix('sys:entity,rig:history')
    .message('entity:history', entity_history_msg)
    .message('entity:restore', entity_restore_msg)
    .message('entity:load', entity_load_msg)

  return {
    name: 'entity-history',
  }
}

// NOTE: valid.Skip(Function) accepts any value, so check for a function here.
function optional_function(value: any) {
  return null == value || 'function' === typeof value
}
