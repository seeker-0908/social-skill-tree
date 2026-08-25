import assert from 'node:assert/strict';
import test from 'node:test';

import { calculateLevel } from '../src/lib/game-config';
import { DOMAINS, SUBSKILLS, addSkillRewards, applyDifficultyToSkillRewards, getDomainXp, getSkillPath, getSkillXp } from '../src/lib/skill-config';
import { migratePersistedState } from '../src/lib/persistence-migration';
import { calculateExperienceRewards, isPersonalDifficulty, personalDifficultyBonus } from '../src/lib/quest-progression';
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

test('quest start records anticipated difficulty and note', () => {
  useGameStore.getState().resetGame();
  const questId = useGameStore.getState().quests[0].id;
  const attemptId = useGameStore.getState().startQuest(questId, 7, 'A personal context note');
  const attempt = useGameStore.getState().questAttempts.find((item) => item.id === attemptId);
  assert.equal(attempt?.anticipatedDifficulty, 7);
  assert.equal(attempt?.startNote, 'A personal context note');
});

test('completed real-world attempt awards global and multiple subskill XP independent of outcome', () => {
  useGameStore.getState().resetGame();
  const questId = useGameStore.getState().quests[0].id;
  const attemptId = useGameStore.getState().startQuest(questId, 7)!;
  assert.equal(useGameStore.getState().finishQuestAttempt(attemptId, 'completed', 5, { summary: 'They said no, and I still made the attempt.', whatHappened: '', whatWentWell: '', whatWasHard: '', whatLearned: '', nextTime: '' }), true);
  const state = useGameStore.getState();
  assert.equal(state.character.xp, 36);
  assert.ok(state.skillProgress['communication.conversation.initiation'].xp > 0);
  assert.ok(state.skillProgress['agency.initiative.starting-interactions'].xp > 0);
  const attempt = state.questAttempts.find((item) => item.id === attemptId);
  assert.equal(attempt?.actualDifficulty, 5);
  assert.match(attempt?.reflection?.summary ?? '', /said no/);
  assert.equal(attempt?.status, 'completed');
});

test('partial attempts receive deterministic half rewards', () => {
  useGameStore.getState().resetGame();
  const questId = useGameStore.getState().quests[0].id;
  const attemptId = useGameStore.getState().startQuest(questId, 7)!;
  assert.equal(useGameStore.getState().finishQuestAttempt(attemptId, 'partial', 6), true);
  assert.equal(useGameStore.getState().character.xp, 18);
  assert.equal(useGameStore.getState().quests.find((item) => item.id === questId)?.status, 'active');
});

test('skipping records history without deducting or awarding XP', () => {
  useGameStore.getState().resetGame();
  useGameStore.getState().addSkillXp('communication.speaking.clarity', 40);
  const before = useGameStore.getState().skillProgress['communication.speaking.clarity'].xp;
  const attemptId = useGameStore.getState().startQuest(useGameStore.getState().quests[0].id, 8)!;
  assert.equal(useGameStore.getState().skipQuestAttempt(attemptId), true);
  assert.equal(useGameStore.getState().skillProgress['communication.speaking.clarity'].xp, before);
  assert.equal(useGameStore.getState().questAttempts.find((item) => item.id === attemptId)?.status, 'skipped');
});

test('personal difficulty bonus is bounded and does not favor rating 10', () => {
  assert.equal(personalDifficultyBonus(8), 0.3);
  assert.equal(personalDifficultyBonus(10), 0.2);
  assert.ok(Math.max(...Array.from({ length: 10 }, (_, index) => personalDifficultyBonus(index + 1))) <= 0.3);
});

test('authored and personal difficulty interact deterministically', () => {
  const rewards = calculateExperienceRewards({ baseGlobalXp: 20, baseGold: 10, skillRewards: [{ subskillId: 'communication.speaking.clarity', xp: 10 }], authoredDifficulty: 'hard', anticipatedDifficulty: 8, status: 'completed' });
  assert.deepEqual(rewards, { globalXp: 59, gold: 20, skillRewards: [{ subskillId: 'communication.speaking.clarity', xp: 30 }] });
});

test('invalid personal difficulty is rejected', () => {
  assert.equal(isPersonalDifficulty(0), false);
  assert.equal(isPersonalDifficulty(11), false);
  assert.equal(isPersonalDifficulty(4.5), false);
  useGameStore.getState().resetGame();
  assert.equal(useGameStore.getState().startQuest(useGameStore.getState().quests[0].id, 11), null);
});

test('reflection can be added after an attempt without changing rewards', () => {
  useGameStore.getState().resetGame();
  const attemptId = useGameStore.getState().startQuest(useGameStore.getState().quests[0].id, 5)!;
  useGameStore.getState().finishQuestAttempt(attemptId, 'completed', 4);
  const xp = useGameStore.getState().character.xp;
  assert.equal(useGameStore.getState().updateAttemptReflection(attemptId, { summary: 'Learned something useful.', whatHappened: '', whatWentWell: '', whatWasHard: '', whatLearned: '', nextTime: '' }), true);
  assert.equal(useGameStore.getState().character.xp, xp);
  assert.equal(useGameStore.getState().questAttempts.find((item) => item.id === attemptId)?.reflection?.summary, 'Learned something useful.');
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

test('migrates Phase 2 state while preserving skill progress and adding quest history fields', () => {
  const migrated = migratePersistedState({
    skillProgress: { 'communication.speaking.clarity': { subskillId: 'communication.speaking.clarity', xp: 75 } },
    quests: [{ id: 'quest', title: 'Existing quest', skillRewards: [{ subskillId: 'communication.speaking.clarity', xp: 10 }] }],
  }, 2);
  assert.equal((migrated.skillProgress as Record<string, { xp: number }>)['communication.speaking.clarity'].xp, 75);
  assert.equal((migrated.quests as Array<Record<string, unknown>>)[0].activityKind, 'practice');
  assert.deepEqual(migrated.questAttempts, []);
});

test('version 3 migration preserves reflections and difficulty history', () => {
  const attempt = { id: 'attempt', status: 'completed', anticipatedDifficulty: 7, actualDifficulty: 4, reflection: { summary: 'Private note' } };
  const migrated = migratePersistedState({ questAttempts: [attempt] }, 3);
  assert.deepEqual((migrated.questAttempts as unknown[])[0], attempt);
});
