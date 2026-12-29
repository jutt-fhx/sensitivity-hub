// Reads the signed-in user's own role document (Console-managed, never written
// by the client) to decide which moderation links to show.
export async function myModeration(db, fs, uid) {
  const role = (await fs.getDoc(fs.doc(db, 'admins', uid))).data();
  const has = (p) => role?.role === 'superAdmin'
    || (role?.role === 'admin' && role.active === true && role.permissions?.includes(p));
  return [['teams', 'moderateTeams'], ['guilds', 'moderateGuilds']].filter(([, p]) => has(p)).map(([c]) => c);
}
