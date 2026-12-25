import { Color, IndexRange } from 'pixel_combats/basic';
import {
    Teams, Spawns, Ui, Chat, Timers,
    Players, AreaService, AreaViewService
} from 'pixel_combats/room';

// =====================================
// FOCUS — SEARCH & DESTROY
// BlankGround 100x100
// =====================================

Teams.Add(
    'Phantoms',
    'ФАНТОМЫ',
    new Color(1, 0.15, 0.15)
);

Teams.Add(
    'Titans',
    'ТИТАНЫ',
    new Color(0.15, 0.45, 1)
);

const teams = {
    Phantoms: Teams.Get('Phantoms'),
    Titans: Teams.Get('Titans')
};

teams.Phantoms.Spawns.SpawnPointsGroups.Add(1);
teams.Titans.Spawns.SpawnPointsGroups.Add(2);

Teams.OnRequestJoinTeam.Add((player, team) => {
    team.Add(player);
});

Teams.OnPlayerChangeTeam.Add(player => {
    if (player.Team) player.Spawns.Spawn();
});

// =====================================
// НАСТРОЙКИ
// =====================================

const ROUND_TIME = 120;
const DEVICE_TIME = 40;
const PLANT_TIME = 5;
const DEFUSE_TIME = 7;
const BREAK_TIME = 8;
const WIN_ROUNDS = 8;

Spawns.GetContext().RespawnTime.Value = 9999;

const ui = Ui.GetContext();
const timer = Timers.GetContext().Get('focus_snd');

ui.MainTimerId.Value = timer.Id;

const colors = {
    A: new Color(1, 0.2, 0.2),
    B: new Color(1, 0.65, 0.1)
};

// =====================================
// СОСТОЯНИЕ МАТЧА
// =====================================

let phase = 'waiting';
let time = ROUND_TIME;
let round = 1;

let planted = false;
let plantedSite = null;
let action = null;
let carrier = null;

const score = {
    Phantoms: 0,
    Titans: 0
};

const sites = {};
const alive = new Set();

let origin = null;

// =====================================
// ИНТЕРФЕЙС
// =====================================

function show(text) {
    ui.Hint.Value = text;
}

function scoreboard() {
    return 'ФАНТОМЫ ' + score.Phantoms +
        ' : ' + score.Titans + ' ТИТАНЫ';
}

function clock(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;

    return m + ':' + String(s).padStart(2, '0');
}

function teamId(player) {
    return player.Team ? player.Team.Id : null;
}

function playersOf(team) {
    return Players.All.filter(
        p => teamId(p) === team
    );
}

// =====================================
// ЗОНЫ A И B
// =====================================

function createSite(name, x, y, z) {
    const area = AreaService.Get(
        'focus_site_' + name
    );

    if (area.Ranges.Count > 0) {
        area.Ranges.Clear();
    }

    area.Ranges.Add(new IndexRange(
        x - 3, y - 1, z - 3,
        x + 4, y + 3, z + 4
    ));

    const view = AreaViewService.GetContext()
        .Get('focus_site_view_' + name);

    view.Area = area;
    view.Color = colors[name];
    view.Enable = true;

    sites[name] = { area, view };
}

function setupSites(pos) {
    origin = {
        x: pos.x,
        y: pos.y,
        z: pos.z
    };

    createSite(
        'A',
        origin.x - 22,
        origin.y,
        origin.z - 15
    );

    createSite(
        'B',
        origin.x + 22,
        origin.y,
        origin.z + 15
    );

    show('Зоны A и B установлены!');
}

function inside(site, pos) {
    if (!site) return false;

    for (const range of site.area.Ranges.All) {
        const s = range.Start;
        const e = range.End;

        if (
            pos.x >= s.x && pos.x < e.x &&
            pos.y >= s.y && pos.y < e.y &&
            pos.z >= s.z && pos.z < e.z
        ) return true;
    }

    return false;
}

// =====================================
// ИГРОКИ
// =====================================

function isAlive(player) {
    return player.IsAlive &&
        player.Spawns.IsSpawned;
}

function countAlive(team) {
    return playersOf(team).filter(isAlive).length;
}

function selectCarrier() {
    const attackers = playersOf('Phantoms');

    carrier = attackers.length
        ? attackers[0]
        : null;

    if (carrier) {
        show('Устройство выдано атакующему!');
    }
}

// =====================================
// НАЧАЛО РАУНДА
// =====================================

function startRound() {
    if (!sites.A || !sites.B) {
        phase = 'waiting';
        show('Сначала поставь центр: /center');
        return;
    }

    if (
        playersOf('Phantoms').length === 0 ||
        playersOf('Titans').length === 0
    ) {
        phase = 'waiting';
        show('Нужны игроки в обеих командах');
        return;
    }

    phase = 'playing';
    time = ROUND_TIME;

    planted = false;
    plantedSite = null;
    action = null;

    for (const name in sites) {
        sites[name].view.Color = colors[name];
        sites[name].view.Enable = true;
    }

    for (const player of Players.All) {
        if (player.Team) {
            player.Spawns.Spawn();
        }
    }

    selectCarrier();

    show(
        'РАУНД ' + round +
        ' | ' + scoreboard()
    );
}

// =====================================
// КОНЕЦ РАУНДА
// =====================================

function finishRound(winner, reason) {
    if (phase !== 'playing') return;

    phase = 'break';
    action = null;
    carrier = null;

    score[winner]++;

    const name = winner === 'Phantoms'
        ? 'ФАНТОМЫ'
        : 'ТИТАНЫ';

    show(
        'ПОБЕДА: ' + name +
        ' | ' + reason +
        ' | ' + scoreboard()
    );

    if (score[winner] >= WIN_ROUNDS) {
        phase = 'finished';

        show(
            'МАТЧ ОКОНЧЕН! ' +
            name + ' | ' + scoreboard()
        );

        return;
    }

    time = BREAK_TIME;
}

// =====================================
// УСТАНОВКА УСТРОЙСТВА
// =====================================

function startPlant(player) {
    if (phase !== 'playing' || planted) return;
    if (teamId(player) !== 'Phantoms') return;
    if (!isAlive(player)) return;
    if (player !== carrier) {
        show('У тебя нет устройства');
        return;
    }

    if (action) return;

    let site = null;

    for (const name of ['A', 'B']) {
        if (inside(sites[name], player.PositionIndex)) {
            site = name;
            break;
        }
    }

    if (!site) {
        show('Нужно находиться в зоне A или B');
        return;
    }

    action = {
        type: 'plant',
        player: player,
        site: site,
        left: PLANT_TIME
    };

    show('Установка в зоне ' + site + '...');
}

// =====================================
// ОБЕЗВРЕЖИВАНИЕ
// =====================================

function startDefuse(player) {
    if (phase !== 'playing' || !planted) return;
    if (teamId(player) !== 'Titans') return;
    if (!isAlive(player) || action) return;

    if (!inside(
        sites[plantedSite],
        player.PositionIndex
    )) {
        show('Подойди к установленному устройству');
        return;
    }

    action = {
        type: 'defuse',
        player: player,
        site: plantedSite,
        left: DEFUSE_TIME
    };

    show('Обезвреживание...');
}

// =====================================
// ПРОГРЕСС ДЕЙСТВИЙ
// =====================================

function updateAction() {
    if (!action) return;

    const a = action;

    if (
        !isAlive(a.player) ||
        !inside(sites[a.site], a.player.PositionIndex)
    ) {
        action = null;
        show('Действие прервано');
        return;
    }

    a.left--;

    if (a.left > 0) {
        show(
            (a.type === 'plant'
                ? 'Установка: '
                : 'Обезвреживание: ') +
            a.left + ' сек.'
        );
        return;
    }

    action = null;

    if (a.type === 'plant') {
        planted = true;
        plantedSite = a.site;
        carrier = null;
        time = DEVICE_TIME;

        sites[a.site].view.Color =
            new Color(1, 0, 0);

        show(
            'УСТРОЙСТВО УСТАНОВЛЕНО! ' +
            a.site + ' | ' + DEVICE_TIME + ' сек.'
        );
    } else {
        finishRound(
            'Titans',
            'Устройство обезврежено'
        );
    }
}

// =====================================
// ГЛАВНЫЙ ТАЙМЕР
// =====================================

function tick() {
    if (phase === 'waiting' ||
        phase === 'finished') return;

    if (phase === 'break') {
        time--;

        if (time <= 0) {
            round++;
            startRound();
        }

        return;
    }

    if (phase !== 'playing') return;

    updateAction();

    if (phase !== 'playing') return;

    const attackers = countAlive('Phantoms');
    const defenders = countAlive('Titans');

    if (defenders === 0) {
        finishRound('Phantoms', 'Команда устранена');
        return;
    }

    if (!planted && attackers === 0) {
        finishRound('Titans', 'Команда устранена');
        return;
    }

    time--;

    if (time <= 0) {
        if (planted) {
            finishRound('Phantoms', 'Время устройства вышло');
        } else {
            finishRound('Titans', 'Время раунда вышло');
        }

        return;
    }

    show(
        (planted ? 'УСТРОЙСТВО' : 'РАУНД ' + round) +
        ' | ' + clock(time) +
        ' | ' + scoreboard()
    );
}

timer.OnTimer.Add(tick);

// =====================================
// КОМАНДЫ ЧАТА
// =====================================

Chat.OnMessage.Add(message => {
    if (!message.Text || message.Sender === 0) return;

    const player = Players.GetByRoomId(
        message.Sender
    );

    if (!player) return;

    const cmd = message.Text.trim().toLowerCase();

    if (cmd === '/help') {
        show(
            '/center — центр карты | ' +
            '/start — начать | ' +
            '/plant — установка | ' +
            '/defuse — обезвреживание | ' +
            '/score — счёт | /restart'
        );
        return;
    }

    if (cmd === '/center') {
        if (phase === 'playing') return;

        setupSites(player.PositionIndex);
        return;
    }

    if (cmd === '/plant') {
        startPlant(player);
        return;
    }

    if (cmd === '/defuse') {
        startDefuse(player);
        return;
    }

    if (cmd === '/cancel') {
        if (action && action.player === player) {
            action = null;
            show('Действие отменено');
        }
        return;
    }

    if (cmd === '/score') {
        show(scoreboard());
        return;
    }

    if (cmd === '/start') {
        if (phase === 'waiting') startRound();
        return;
    }

    if (cmd === '/restart') {
        score.Phantoms = 0;
        score.Titans = 0;
        round = 1;
        startRound();
        return;
    }
});

// =====================================
// ЗАПУСК
// =====================================

show('FOCUS S&D | /help | /center');
timer.RestartLoop(1);
