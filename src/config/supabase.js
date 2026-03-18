import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://viyuermtzwgczqktlnwz.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZpeXVlcm10endnY3pxa3Rsbnd6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM4NTc4NDksImV4cCI6MjA4OTQzMzg0OX0.246YByp0XetQygMcHVZTD2rNvMzhOPyll1HONEz3zic';

export const supabase = createClient(supabaseUrl, supabaseKey);
