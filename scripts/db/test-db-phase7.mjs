import assert from "node:assert/strict";
import { as, createDb, createUser } from "./harness.mjs";
import { expectError, join, seedSession, seedTeacherWithActivity, uuid } from "./fixtures.mjs";

// 0027: Dictation/Shadowing in derived_modes, Arcade homework, Conversation Wheel results.
const db = await createDb();
const asUser = (userId, sql, params) => as(db, { role: "authenticated", userId }, (tx) => tx.query(sql, params));

const teacher = await seedTeacherWithActivity(db, { items: 4 });
const deckId = uuid();
await asUser(teacher.ownerId, `select public.save_activity($1)`, [JSON.stringify({ id: deckId, title: "Deck", items: [{ id: uuid(), prompt: "a", answer: "b" }, { id: uuid(), prompt: "c", answer: "d" }], games: ["quiz"], derived_modes: ["dictation", "shadowing", "typing-rush"] })]);
assert.deepEqual((await db.query(`select derived_modes from public.activity_sets where id = $1`, [deckId])).rows[0].derived_modes, ["dictation", "shadowing", "typing-rush"], "decks that fit Dictation and Shadowing save again");

const classId = uuid();
await db.query(`insert into public.classrooms(id, owner_id, name, join_code) values ($1, $2, 'Class', 'ARC234')`, [classId, teacher.ownerId]);
const student = uuid();
await createUser(db, student, "arcade@t.test");
await db.query(`insert into public.student_profiles(user_id, username) values ($1, 'arcade.kid')`, [student]);
await asUser(student, `select * from public.join_classroom_account('ARC234')`);
const memberId = (await db.query(`select id from public.class_members where user_id = $1`, [student])).rows[0].id;
const assign = async (gameType) => (await db.query(`insert into public.assignments(classroom_id, activity_set_id, title, game_type) values ($1, $2, 'HW', $3) returning id`, [classId, deckId, gameType])).rows[0].id;
const submit = (assignmentId, gameType) => asUser(student, `select * from public.submit_assignment_attempt($1, $2, $3, 200, 2, 2)`, [assignmentId, memberId, gameType]);

const dictationHw = await assign("dictation");
assert.equal((await submit(dictationHw, "dictation")).rows[0].game_type, "dictation", "Dictation can be assigned and submitted");
await expectError(submit(dictationHw, "quiz"), /different game mode/, "an assigned mode stays required");
const freeHw = await assign(null);
assert.equal((await submit(freeHw, "typing-rush")).rows[0].game_type, "typing-rush", "students may choose an arcade mode the deck fits");
await expectError(submit(freeHw, "boss-battle"), /does not fit/, "…but not one the deck does not fit");
await expectError(submit(freeHw, "matching"), /not enabled/, "classic modes still need to be enabled");
await expectError(submit(freeHw, "not-a-mode"), /Unsupported/, "unknown modes are refused");
await expectError(assign("not-a-mode"), /assignments_game_type_check/, "unknown modes cannot be assigned");

// Conversation Wheel: team results from the room state.
const wheel = await seedSession(db, { ownerId: teacher.ownerId, activityId: teacher.activityId, mode: "team" });
const teams = [];
for (const name of ["Owls", "Foxes"]) teams.push((await db.query(`insert into public.teams(session_id, name, color) values ($1, $2, '#000') returning id`, [wheel.sessionId, name])).rows[0].id);
await join(db, wheel.roomCode, "Lia");
await db.query(`update public.game_sessions set settings = $2 where id = $1`, [wheel.sessionId, JSON.stringify({ liveGameMode: "conversation-wheel", conversationWheelState: { phase: "finished", teamScores: { [teams[0]]: 30, [teams[1]]: 50 } } })]);
await asUser(teacher.ownerId, `select public.finalize_classplay_session($1)`, [wheel.sessionId]);
const results = (await db.query(`select team_id, player_id, score from public.game_results where session_id = $1 order by score`, [wheel.sessionId])).rows;
assert.deepEqual(results.map((r) => [r.team_id, r.player_id, r.score]), [[teams[0], null, 30], [teams[1], null, 50]], "wheel results are saved per team");

console.log("DB phase 7 (arcade homework, wheel results) passed.");
