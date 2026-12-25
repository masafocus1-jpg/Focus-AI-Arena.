import { Teams, Spawns, Chat, Bots, Players, Timers, Ui } from 'pixel_combats/room';
import { Color, Vector3 } from 'pixel_combats/basic';

// Prototype: no external AI or network access. Host controls the NPC.
Teams.Add('Blue', 'Teams/Blue', new Color(0, 0, 1, 0));
Teams.Add('Red', 'Teams/Red', new Color(1, 0, 0, 0));
Teams.Get('Blue').Spawns.SpawnPointsGroups.Add(1);
Teams.Get('Red').Spawns.SpawnPointsGroups.Add(2);
Teams.OnRequestJoinTeam.Add((player, team) => team.Add(player));
Teams.OnPlayerChangeTeam.Add(player => player.Spawns.Spawn());
Spawns.GetContext().RespawnTime.Value = 3;
Ui.GetContext().Hint.Value = 'Focus AI Arena | /start | Фокус, привет';

let bot = null, ownerId = null, following = false;
const timer = Timers.GetContext().Get('focus-follow');
const replies = [
 [/привет|здравств/i, 'Привет! Я Focus, помощник этой арены.'],
 [/как дела/i, 'Всё готово к игре!'],
 [/кто ты|что ты/i, 'Я Focus — игровой NPC с простыми ответами.'],
 [/помощ|команд/i, 'Команды: /start, /follow, /stop, /leave.'],
];
function say(player, text) { if (player) player.PopUp('Focus: ' + text); }
function getOwner() { return ownerId ? Players.Get(ownerId) : null; }
function park() {
  following = false; timer.Stop();
  if (bot && bot.Alive) {
    bot.Attack = false;
    bot.SetPositionAndDirection(new Vector3(0, -1000, 0), new Vector3(0, 0, 1));
  }
  bot = null; ownerId = null;
}
function start(player) {
  if (ownerId && ownerId !== player.Id && getOwner()) return;
  if (bot && bot.Alive) { following = true; timer.RestartLoop(1); say(player, 'Я уже здесь!'); return; }
  const p = player.Position;
  bot = Bots.CreateHuman({Position: new Vector3(p.x + 1, p.y, p.z), LookAt: p, SkinId: 11, WeaponId: 0});
  if (!bot) return;
  ownerId = player.Id; following = true; timer.RestartLoop(1);
  say(player, 'Помощник появился. /stop — пауза.');
}
timer.OnTimer.Add(() => {
  const p = getOwner();
  if (!p || !bot || !bot.Alive) { park(); return; }
  if (!following || !p.IsAlive) return;
  const a = bot.Position, b = p.Position;
  const dx = b.x-a.x, dz = b.z-a.z, d = Math.sqrt(dx*dx+dz*dz);
  if (d > 2.5) {
    const step = Math.min(1.5, d-2);
    bot.SetPositionAndDirection(new Vector3(a.x+dx/d*step, b.y, a.z+dz/d*step), new Vector3(dx/d,0,dz/d));
  } else bot.LookAt(b);
});
Chat.OnMessage.Add(message => {
  if (!message.Text || message.Sender === 0) return;
  const player = Players.GetByRoomId(message.Sender);
  if (!player) return;
  const text = message.Text.trim();
  if (text.toLowerCase() === '/start') { start(player); return; }
  if (player.Id === ownerId) {
    if (text === '/stop') { following = false; say(player, 'Пауза.'); return; }
    if (text === '/follow') { following = true; say(player, 'Следую.'); return; }
    if (text === '/leave') { park(); say(player, 'До встречи!'); return; }
  }
  if (!bot || !bot.Alive || !/^фокус(?:\s|[,!:.?]|$)/i.test(text)) return;
  const q = text.replace(/^фокус[\s,!:?.]*/i, '');
  const hit = replies.find(r => r[0].test(q));
  say(player, hit ? hit[1] : 'Пока я отвечаю по шаблонам. Спроси, кто я, или напиши «Фокус, привет».');
});
Players.OnPlayerDisconnected.Add(player => { if (player.Id === ownerId) park(); });
