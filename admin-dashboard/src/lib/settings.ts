import { 
  doc, 
  getDoc, 
  setDoc, 
  onSnapshot 
} from 'firebase/firestore';
import { auth, db, waitForAuth } from './firebase';
import { AdminSettings } from '../types';
import { 
  PRODUCT_TYPES, 
  FRAME_COLORS 
} from '../constants';

const SETTINGS_DOC_ID = 'appSettings';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const DEFAULT_SETTINGS: AdminSettings = {
  defaultUnitPrice: 480,
  defaultDeliveryCharge: 60,
  businessName: 'Sawah',
  instagramHandle: 'sawah.official',
  productTypes: PRODUCT_TYPES,
  frameColors: FRAME_COLORS,
  monthlyCosts: {},
  ownerPercentages: {
    faraz: 50,
    arifeen: 50,
  },
  productCosts: {},
  packagingItems: [
    'Kraft Wrapped',
    'Jute Rope',
    'Bubble Wrap',
    'Logo Sticker',
    'Thank You Card',
    'Chocolate'
  ],
};

export async function getAdminSettings(): Promise<AdminSettings> {
  const path = `settings/${SETTINGS_DOC_ID}`;
  try {
    await waitForAuth();
    const docRef = doc(db, 'settings', SETTINGS_DOC_ID);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      return docSnap.data() as AdminSettings;
    } else {
      // If we are initialized as admin, we can set defaults
      try {
        await setDoc(docRef, DEFAULT_SETTINGS);
      } catch (e) {
        console.warn('Could not initialize defaults on server, using local defaults:', e);
      }
      return DEFAULT_SETTINGS;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return DEFAULT_SETTINGS;
  }
}

export async function updateAdminSettings(settings: AdminSettings) {
  const path = `settings/${SETTINGS_DOC_ID}`;
  try {
    await waitForAuth();
    const docRef = doc(db, 'settings', SETTINGS_DOC_ID);
    await setDoc(docRef, settings, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToSettings(
  callback: (settings: AdminSettings) => void,
  onError?: (error: Error) => void
) {
  const path = `settings/${SETTINGS_DOC_ID}`;
  const docRef = doc(db, 'settings', SETTINGS_DOC_ID);
  
  let unsubscribe: (() => void) | null = null;
  let isCancelled = false;

  waitForAuth().then(() => {
    if (isCancelled) return;
    unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        callback(docSnap.data() as AdminSettings);
      } else {
        callback(DEFAULT_SETTINGS);
      }
    }, (error) => {
      const err = new Error(JSON.stringify({
        error: error.message,
        operationType: OperationType.GET,
        path,
        authInfo: {
          userId: auth.currentUser?.uid,
          email: auth.currentUser?.email,
        }
      }));
      console.error('Firestore Error: ', err.message);
      if (onError) onError(err);
    });
  }).catch(err => {
    console.warn('Failed to subscribe to settings:', err);
  });

  return () => {
    isCancelled = true;
    if (unsubscribe) unsubscribe();
  };
}
