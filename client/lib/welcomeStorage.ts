export const WELCOME_STORAGE_KEY = 'flowstate-welcomed-v1'

// Pseudocode:
//   hasSeenWelcome  -> true once this visit has been past the welcome screen
//   markWelcomeSeen -> remember that until the tab is closed, so a refresh or
//                      signing in doesn't show it again but the next visit does
//   if the browser blocks storage, the welcome also shows after a refresh

export function hasSeenWelcome(): boolean {
  try {
    return sessionStorage.getItem(WELCOME_STORAGE_KEY) !== null
  } catch {
    return false
  }
}

export function markWelcomeSeen(): void {
  try {
    sessionStorage.setItem(WELCOME_STORAGE_KEY, 'seen')
  } catch {
    // Entering the app matters more than remembering the visit
  }
}
