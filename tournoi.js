import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';

export const data = new SlashCommandBuilder()
  .setName('match')
  .setDescription('Gerer les matchs');

export async function execute(interaction, supabase) {
  const subcommand = interaction.options.getSubcommand();

  // Get player
  const { data: player } = await supabase
    .from('players')
    .select('*')
    .eq('discord_id', interaction.user.id)
    .single();

  if (!player) {
    return interaction.reply({
      content: 'Vous devez d\'abord vous inscrire a un tournoi avec `/inscrire`.',
      ephemeral: true,
    });
  }

  if (subcommand === 'prochain') {
    // Find next match
    const { data: matches } = await supabase
      .from('matches')
      .select(`
        *,
        tournament:tournaments(name),
        player1:players!matches_player1_id_fkey(discord_username),
        player2:players!matches_player2_id_fkey(discord_username)
      `)
      .or(`player1_id.eq.${player.id},player2_id.eq.${player.id}`)
      .in('status', ['pending', 'scheduled'])
      .order('round', { ascending: true })
      .limit(1);

    if (!matches || matches.length === 0) {
      return interaction.reply({
        content: 'Vous n\'avez pas de match a venir.',
        ephemeral: true,
      });
    }

    const match = matches[0];
    const opponent = match.player1_id === player.id
      ? match.player2?.discord_username
      : match.player1?.discord_username;

    const embed = new EmbedBuilder()
      .setColor(0x00ff88)
      .setTitle('⚔️ Votre prochain match')
      .addFields(
        { name: 'Tournoi', value: match.tournament.name, inline: true },
        { name: 'Tour', value: `Tour ${match.round}`, inline: true },
        { name: 'Adversaire', value: opponent || 'En attente', inline: true },
      )
      .setTimestamp();

    if (match.scheduled_at) {
      embed.addFields({
        name: 'Date',
        value: new Date(match.scheduled_at).toLocaleDateString('fr-FR', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          hour: '2-digit',
          minute: '2-digit',
        }),
      });
    }

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }

  if (subcommand === 'resultat') {
    const myScore = interaction.options.getInteger('mon_score');
    const opponentScore = interaction.options.getInteger('score_adversaire');

    await interaction.deferReply({ ephemeral: true });

    // Find current match
    const { data: matches } = await supabase
      .from('matches')
      .select(`
        *,
        tournament:tournaments(name),
        player1:players!matches_player1_id_fkey(*),
        player2:players!matches_player2_id_fkey(*)
      `)
      .or(`player1_id.eq.${player.id},player2_id.eq.${player.id}`)
      .in('status', ['pending', 'scheduled', 'in_progress'])
      .order('round', { ascending: true })
      .limit(1);

    if (!matches || matches.length === 0) {
      return interaction.editReply({
        content: 'Vous n\'avez pas de match en cours.',
      });
    }

    const match = matches[0];

    // Determine scores based on which player submitted
    const isPlayer1 = match.player1_id === player.id;
    const player1Score = isPlayer1 ? myScore : opponentScore;
    const player2Score = isPlayer1 ? opponentScore : myScore;
    const winnerId = player1Score > player2Score ? match.player1_id : match.player2_id;

    // Update match
    const { error: updateError } = await supabase
      .from('matches')
      .update({
        player1_score: player1Score,
        player2_score: player2Score,
        winner_id: winnerId,
        status: 'completed',
        played_at: new Date().toISOString(),
      })
      .eq('id', match.id);

    if (updateError) {
      return interaction.editReply({
        content: 'Erreur lors de la soumission du resultat.',
      });
    }

    // Update player stats
    const loserId = winnerId === match.player1_id ? match.player2_id : match.player1_id;
    const winnerGoals = winnerId === match.player1_id ? player1Score : player2Score;
    const loserGoals = winnerId === match.player1_id ? player2Score : player1Score;

    // Update winner stats
    await supabase.rpc('update_player_stats', {
      p_player_id: winnerId,
      p_won: true,
      p_goals_scored: winnerGoals,
      p_goals_conceded: loserGoals,
    }).catch(() => {
      // Fallback if RPC doesn't exist
      supabase
        .from('player_stats')
        .update({
          wins: supabase.raw('wins + 1'),
          total_matches: supabase.raw('total_matches + 1'),
          goals_scored: supabase.raw(`goals_scored + ${winnerGoals}`),
          goals_conceded: supabase.raw(`goals_conceded + ${loserGoals}`),
        })
        .eq('player_id', winnerId);
    });

    // Update loser stats
    await supabase.rpc('update_player_stats', {
      p_player_id: loserId,
      p_won: false,
      p_goals_scored: loserGoals,
      p_goals_conceded: winnerGoals,
    }).catch(() => {
      // Fallback
      supabase
        .from('player_stats')
        .update({
          losses: supabase.raw('losses + 1'),
          total_matches: supabase.raw('total_matches + 1'),
          goals_scored: supabase.raw(`goals_scored + ${loserGoals}`),
          goals_conceded: supabase.raw(`goals_conceded + ${winnerGoals}`),
        })
        .eq('player_id', loserId);
    });

    const won = winnerId === player.id;
    const embed = new EmbedBuilder()
      .setColor(won ? 0x00ff88 : 0xff4444)
      .setTitle(won ? '🎉 Victoire!' : '😔 Defaite')
      .setDescription(`Resultat du match enregistre.`)
      .addFields(
        { name: 'Score', value: `${myScore} - ${opponentScore}`, inline: true },
        { name: 'Tournoi', value: match.tournament.name, inline: true },
      )
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  }
}
