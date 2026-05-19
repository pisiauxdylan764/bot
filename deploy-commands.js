import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';

export const data = new SlashCommandBuilder()
  .setName('profil')
  .setDescription('Gerer votre profil');

export async function execute(interaction, supabase) {
  const subcommand = interaction.options.getSubcommand();

  if (subcommand === 'voir') {
    const { data: player } = await supabase
      .from('players')
      .select('*')
      .eq('discord_id', interaction.user.id)
      .single();

    if (!player) {
      return interaction.reply({
        content: 'Vous n\'avez pas encore de profil. Inscrivez-vous a un tournoi avec `/inscrire`.',
        ephemeral: true,
      });
    }

    const embed = new EmbedBuilder()
      .setColor(0x00ff88)
      .setTitle(`👤 Profil de ${player.discord_username}`)
      .setThumbnail(interaction.user.displayAvatarURL())
      .addFields(
        { name: 'Discord ID', value: player.discord_id, inline: true },
        { name: 'Plateforme', value: player.platform?.toUpperCase() || 'Non defini', inline: true },
        { name: 'EA ID', value: player.ea_id || 'Non defini', inline: true },
        { name: 'Inscrit depuis', value: new Date(player.created_at).toLocaleDateString('fr-FR'), inline: true },
      )
      .setFooter({ text: 'Utilisez /profil modifier pour changer vos informations' })
      .setTimestamp();

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }

  if (subcommand === 'modifier') {
    const eaId = interaction.options.getString('ea_id');
    const platform = interaction.options.getString('plateforme');

    if (!eaId && !platform) {
      return interaction.reply({
        content: 'Veuillez specifier au moins une information a modifier.',
        ephemeral: true,
      });
    }

    await interaction.deferReply({ ephemeral: true });

    const { data: player } = await supabase
      .from('players')
      .select('*')
      .eq('discord_id', interaction.user.id)
      .single();

    if (!player) {
      return interaction.editReply({
        content: 'Vous n\'avez pas encore de profil. Inscrivez-vous a un tournoi avec `/inscrire`.',
      });
    }

    const updates = {};
    if (eaId) updates.ea_id = eaId;
    if (platform) updates.platform = platform;

    const { error } = await supabase
      .from('players')
      .update(updates)
      .eq('id', player.id);

    if (error) {
      return interaction.editReply({
        content: 'Erreur lors de la mise a jour du profil.',
      });
    }

    const embed = new EmbedBuilder()
      .setColor(0x00ff88)
      .setTitle('✅ Profil mis a jour')
      .setDescription('Vos informations ont ete modifiees.')
      .addFields(
        ...(eaId ? [{ name: 'EA ID', value: eaId, inline: true }] : []),
        ...(platform ? [{ name: 'Plateforme', value: platform.toUpperCase(), inline: true }] : []),
      )
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  }
}
