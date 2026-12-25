import { Color, IndexRange } from 'pixel_combats/basic';
import {
    Teams, Spawns, Ui, Chat, Timers,
    Players, AreaService, AreaViewService
} from 'pixel_combats/room';

// FOCUS DOMINATION

Teams.Add('Phantoms', 'ФАНТОМЫ', new Color(0.65, 0.15, 1));
Teams.Add('Titans', 'ТИТАНЫ', new Color(1, 0.5, 0.05));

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

Spawns.GetContext().RespawnTime.Value = 3;

const ui = Ui.GetContext();
const timer = Timers.GetContext().Get('focus_domination');

ui.MainTimerId.Value = timer.Id;

const TARGET = 150;
const CAPTURE_TIME = 5;

const colors = {
    neutral: new Color(1, 1, 1),
    Phantoms: new Color(0.65, 0.15, 1),
    Titans: new Color(1, 0.5, 0.05)
};

const points = {};
const score = { Phantoms: 0, Titans: 0 };

let active = true;

function show(text) {
    ui.Hint.Value = text;
}

function scoreboard() {
    return 'Фантомы ' + score.Phantoms +
        ' : ' + score.Titans + ' Титаны';
}

function paint(point) {
    point.view.Color = colors[point.owner || 'neutral'];
    point.view.Enable = true;
}

function placePoint(name, player) {
    const pos = player.PositionIndex;

    const area = AreaService.Get('focus_point_' + name);

    const range = new IndexRange(
        pos.x - 3, pos.y - 1, pos.z - 3,
        pos.x + 4, pos.y + 3, pos.z + 4
    );

    if (area.Ranges.Count > 0) area.Ranges.Clear();

    area.Ranges.Add(range);

    const view = AreaViewService.GetContext()
        .Get('focus_view_' + name);

    view.Area = area;

    points[name] = {
        area: area,
        view: view,
        owner: null,
        candidate: null,
        progress: 0
    };

    paint(points[name]);
    show('Точка ' + name.toUpperCase() + ' установлена!');
}

function inside(area, pos) {
    const ranges = area.Ranges.All;

    for (const range of ranges) {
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

function tick() {
    if (!active) return;

    const players = Players.All;

    for (const name in points) {
        const p = points[name];

        let purple = 0;
        let orange = 0;

        for (const player of players) {
            if (!player.IsAlive || !player.Spawns.IsSpawned)
                continue;

            if (!inside(p.area, player.PositionIndex))
                continue;

            if (!player.Team) continue;

            if (player.Team.Id === 'Phantoms') purple++;
            if (player.Team.Id === 'Titans') orange++;
        }

        let candidate = null;

        if (purple > 0 && orange === 0)
            candidate = 'Phantoms';

        if (orange > 0 && purple === 0)
            candidate = 'Titans';

        if (!candidate || candidate === p.owner) {
            p.progress = 0;
            p.candidate = null;
        } else {
            if (p.candidate !== candidate) {
                p.candidate = candidate;
                p.progress = 0;
            }

            p.progress++;

            if (p.progress >= CAPTURE_TIME) {
                p.owner = candidate;
                p.progress = 0;
                p.candidate = null;

                paint(p);

                show(
                    'Точка ' + name.toUpperCase() +
                    ' захвачена! ' + scoreboard()
                );
            }
        }

        if (p.owner && !(purple > 0 && orange > 0)) {
            score[p.owner]++;
        }
    }

    if (score.Phantoms >= TARGET ||
        score.Titans >= TARGET) {

        active = false;
        timer.Stop();

        const winner = score.Phantoms >= TARGET
            ? 'ФАНТОМЫ'
            : 'ТИТАНЫ';

        show('ПОБЕДА: ' + winner + ' | ' + scoreboard());
    }
}

timer.OnTimer.Add(tick);

Chat.OnMessage.Add(message => {
    if (!message.Text || message.Sender === 0) return;

    const player = Players.GetByRoomId(message.Sender);
    if (!player) return;

    const cmd = message.Text.trim().toLowerCase();

    if (cmd === '/help') {
        show('/point a|b|c — зоны | /score | /restart');
        return;
    }

    if (cmd === '/score') {
        show(scoreboard());
        return;
    }

    const match = cmd.match(/^\/point ([abc])$/);

    if (match) {
        placePoint(match[1], player);
        return;
    }

    if (cmd === '/restart') {
        score.Phantoms = 0;
        score.Titans = 0;

        for (const name in points) {
            const p = points[name];
            p.owner = null;
            p.candidate = null;
            p.progress = 0;
            paint(p);
        }

        active = true;
        timer.RestartLoop(1);
        show('Новый матч! ' + scoreboard());
    }
});

show('FOCUS DOMINATION | /help | /point a');
timer.RestartLoop(1);
