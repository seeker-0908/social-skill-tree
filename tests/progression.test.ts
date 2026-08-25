import assert from 'node:assert/strict';
import test from 'node:test';

import { calculateLevel } from '../src/lib/game-config';
import { DOMAINS, SUBSKILLS, addSkillRewards, applyDifficultyToSkillRewards, getDomainXp, getSkillPath, getSkillXp } from '../src/lib/skill-config';
import { migratePersistedState } from '../src/lib/persistence-migration';
import { useGameStore } from '../src/store/useGameStore';

test('awards XP to a previously unseen registered subskill', () => {
  const next = addSkillRewards({}, [{ subskillId: 'communication.speaking.clarity', xp: 25 }]);
  assert.equal(next?.['communication.speaking.clarity'].xp, 25);
});

test('applies multiple skill rewards from one operation', () => {
  const next = addSkillRewards({}, [
    { subskillId: 'communication.speaking.clarity', xp: 20 },
    { subskillId: 'communication.speaking.flow', xp: 10 },
  ]);
  assert.equal(next?.['communication.speaking.clarity'].xp, 20);
  assert.equal(next?.['communication.speaking.flow'].xp, 10);
});

test('applies the existing difficulty multiplier to every reward', () => {
  assert.deepEqual(applyDifficultyToSkillRewards([{ subskillId: 'communication.speaking.clarity', xp: 20 }], 'hard'), [
    { subskillId: 'communication.speaking.clarity', xp: 45 },
  ]);
});

test('derives levels deterministically from cumulative XP', () => {
  assert.deepEqual(calculateLevel(100), { level: 2, xpIntoLevel: 0, xpForNextLevel: 283 });
});

test('rejects an invalid subskill without partially applying rewards', () => {
  const current = { 'communication.speaking.clarity': { subskillId: 'communication.speaking.clarity', xp: 5 } };
  const next = addSkillRewards(current, [
    { subskillId: 'communication.speaking.clarity', xp: 20 },
    { subskillId: 'not.registered', xp: 20 },
  ]);
  assert.equal(next, null);
  assert.equal(current['communication.speaking.clarity'].xp, 5);
});

test('resolves every configured parent/child path', () => {
  assert.ok(DOMAINS.length > 0);
  for (const subskill of SUBSKILLS) {
    const path = getSkillPath(subskill.id);
    assert.equal(path?.subskill.id, subskill.id);
    assert.equal(path?.skill.id, subskill.skillId);
  }
});

test('derives skill and domain XP from descendant subskills', () => {
  const progress = {
    'communication.speaking.clarity': { subskillId: 'communication.speaking.clarity', xp: 30 },
    'communication.speaking.flow': { subskillId: 'communication.speaking.flow', xp: 20 },
  };
  assert.equal(getSkillXp(progress, 'communication.speaking'), 50);
  assert.equal(getDomainXp(progress, 'communication'), 50);
});

test('quest completion awards global and multiple subskill XP', () => {
  useGameStore.getState().resetGame();
  const questId = useGameStore.getState().quests[0].id;
  const before = useGameStore.getState().character.xp;
  assert.equal(useGameStore.getState().completeQuest(questId), true);
  const state = useGameStore.getState();
  assert.ok(state.character.xp > before);
  assert.ok(state.skillProgress['communication.conversation.initiation'].xp > 0);
  assert.ok(state.skillProgress['agency.initiative.starting-interactions'].xp > 0);
});

test('migrates v1 state without preserving or reinterpreting fixed stats', () => {
  const migrated = migratePersistedState({
    character: { id: 'character', xp: 250, gold: 40, stats: { CHA: { xp: 999, level: 5 } } },
    quests: [{ id: 'quest', statRewards: { CHA: 25 } }],
    inventory: [{ itemId: 'item' }],
  }, 1);
  assert.deepEqual(migrated.skillProgress, {});
  assert.equal((migrated.character as Record<string, unknown>).xp, 250);
  assert.equal('stats' in (migrated.character as Record<string, unknown>), false);
  assert.deepEqual((migrated.quests as Array<Record<string, unknown>>)[0].skillRewards, []);
  assert.deepEqual(migrated.inventory, [{ itemId: 'item' }]);
});
