export function getStageManager(sessionToken) {
	const index = global.stageManagers.findIndex(stageManager => stageManager.sessionToken === sessionToken);
	return global.stageManagers[index].stageManager;
}