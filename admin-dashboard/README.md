# Sawah Dashboard

## Firebase Deployment Instructions

This application uses a **named Firestore database**. To ensure security rules and indexes are deployed to the correct database, follow these steps:

### 1. Database Configuration
The database ID is: `ai-studio-sawahdashboard-de18119d-7c87-4b6d-864c-955e7c6213f4`.

### 2. Deployment Command
When deploying from the Firebase CLI, you must ensure the `firebase.json` targets this database.

Run:
```bash
firebase deploy --only firestore:rules,firestore:indexes
```

The `firebase.json` should contain:
```json
{
  "firestore": [
    {
      "database": "ai-studio-sawahdashboard-de18119d-7c87-4b6d-864c-955e7c6213f4",
      "rules": "firestore.rules",
      "indexes": "firestore.indexes.json"
    }
  ]
}
```

### 3. Troubleshooting Permission Denied
If you see "Permission denied" or "Missing or insufficient permissions":
1. Verify that the user logged into the dashboard is `sawah.life@gmail.com`.
2. Ensure the rules have been deployed to the **named database** (not the `(default)` one).
3. If the app was just deployed, wait 60 seconds for the rules to propagate.
