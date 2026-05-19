import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';

export const data = new SlashCommandBuilder()
  .setName('inscrire')
  .setDescription('S\'inscrire a un tournoi');

export async function execute(interaction, supabase) {
  const tournamentId = interaction.options.getString('tournoi');
  const platform = interaction.options.getString('plateforme');
  const eaId = interaction.options.getString('ea_id');

  await interaction.deferReply({ ephemeral: true });

  // Get or create player
  let { data: player } = await supabase
    .from('players')
    .select('*')
    .eq('discord_id', interaction.user.id)
    .single();

  if (!player) {
    // Create player
    const { data: newPlayer, error: createError } = await supabase
      .from('players')
      .insert({
        discord_id: interaction.user.id,
        discord_username: interaction.user.username,
        platform,
        ea_id: eaId,
      })
      .select()
      .single();

    if (createError) {
      return interaction.editReply({
        content: 'Erreur lors de la creation de votre profil.',
      });
    }

    player = newPlayer;

    // Create player stats
    await supabase.from('player_stats').insert({ player_id: player.id });
  } else {
    // Update player info if provided
    if (platform || eaId) {
      await supabase
        .from('players')
        .update({
          ...(platform && { platform }),
          ...(eaId && { ea_id: eaId }),
          discord_username: interaction.user.username,
        })
        .eq('id', player.id);
    }
  }

  // Get tournament
  const { data: tournament, error: tournamentError } = await supabase
    .from('tournaments')
    .select('*, registrations(count)')
    .eq('id', tournamentId)
    .single();

  if (tournamentError || !tournament) {
    return interaction.editReply({
      content: 'Tournoi non trouve.',
    });
  }

  // Check if registration is open
  if (tournament.status !== 'registration') {
    return interaction.editReply({
      content: 'Les inscriptions pour ce tournoi ne sont pas ouvertes.',
    });
  }

  // Check if tournament is full
  const currentCount = tournament.registrations?.[0]?.count || 0;
  if (currentCount >= tournament.max_players) {
    return interaction.editReply({
      content: 'Ce tournoi est complet.',
    });
  }

  // Check if already registered
  const { data: existingReg } = await supabase
    .from('registrations')
    .select('*')
    .eq('tournament_id', tournamentId)
    .eq('player_id', player.id)
    .single();

  if (existingReg) {
    return interaction.editReply({
      content: 'Vous etes deja inscrit a ce tournoi.',
    });
  }

  // Register
  const { error: regError } = await supabase
    .from('registrations')
    .insert({
      tournament_id: tournamentId,
      player_id: player.id,
      seed: currentCount + 1,
    });

  if (regError) {
    return interaction.editReply({
      content: 'Erreur lors de l\'inscription.',
    });
  }

  const embed = new EmbedBuilder()
    .setColor(0x00ff88)
    .setTitle('✅ Inscription confirmee!')
    .setDescription(`Vous etes inscrit au tournoi **${tournament.name}**`)
    .addFields(
      { name: 'Joueur', value: interaction.user.username, inline: true },
      { name: 'Plateforme', value: platform.toUpperCase(), inline: true },
      { name: 'Position', value: `#${currentCount + 1}`, inline: true },
    )
    .setTimestamp();

  return interaction.editReply({ embeds: [embed] });
}
