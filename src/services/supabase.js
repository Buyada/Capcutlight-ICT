// ============================================================
//  SERVICE SUPABASE
//
//  Configure le client Supabase avec ton URL et ta clé anonyme.
//
//  ⚠️  IMPORTANT : remplace les valeurs ci-dessous par les
//  tiennes disponibles dans ton tableau de bord Supabase :
//  https://app.supabase.com → ton projet → Settings → API
//
//  La clé "anon" est publique : elle peut rester dans le code
//  car les Row Level Security (RLS) de Supabase protège les données.
// ============================================================

import { createClient } from '@supabase/supabase-js';

// ← Remplace par ton URL de projet Supabase
const SUPABASE_URL = 'https://TON_PROJET.supabase.co';

// ← Remplace par ta clé "anon / public" Supabase
const SUPABASE_ANON_KEY = 'TA_CLE_ANON_SUPABASE';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
