import { Color } from 'pixel_combats/basic';
import {
    Teams, Spawns, Ui, Chat
} from 'pixel_combats/room';

// ===== КОМАНДЫ =====

Teams.Add('Blue', 'Синие', new Color(0, 0, 1, 0));
Teams.Add('Red', 'Красные', new Color(1, 0, 0, 0));

Teams.Get('Blue').Spawns.SpawnPointsGroups.Add(1);
Teams.Get('Red').Spawns.SpawnPointsGroups.Add(2);

Teams.OnRequestJoinTeam.Add((player, team) => {
    team.Add(player);
});

Teams.OnPlayerChangeTeam.Add(player => {
    player.Spawns.Spawn();
});

Spawns.GetContext().RespawnTime.Value = 3;

// ===== ПОМОЩНИК FOCUS =====

const ui = Ui.GetContext();

ui.Hint.Value = 'Focus AI Arena | /start';

Chat.OnMessage.Add(message => {
    if (!message.Text || message.Sender === 0) return;

    const msg = message.Text.trim().toLowerCase();
    const name = message.NickName || 'Игрок';

    if (msg === '/start') {
        ui.Hint.Value =
            'Focus: Привет, ' + name +
            '! Напиши /help';
    }

    else if (msg === '/help') {
        ui.Hint.Value =
            'Focus: /start | /help | /about';
    }

    else if (msg === '/about') {
        ui.Hint.Value =
            'Focus AI Arena — игровой помощник';
    }

    else if (
        msg.includes('привет') ||
        msg.includes('здарова')
    ) {
        ui.Hint.Value =
            'Focus: Привет, ' + name + '!';
    }

    else if (
        msg.includes('как дела')
    ) {
        ui.Hint.Value =
            'Focus: Всё отлично! Готов к игре!';
    }

    else if (
        msg.includes('кто ты')
    ) {
        ui.Hint.Value =
            'Focus: Я помощник игровой арены!';
    }

    else if (
        msg.startsWith('фокус,') ||
        msg.startsWith('focus,')
    ) {
        ui.Hint.Value =
            'Focus: Я услышал тебя!';
    }
});
