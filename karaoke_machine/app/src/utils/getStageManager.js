export function getStageManager(sessionToken) {
	const index = global.stageManagers.findIndex(stageManager => stageManager.sessionToken === sessionToken);
	if (index > -1) return global.stageManagers[index].stageManager;
	else return null;
}