export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      user_profiles: {
        Row: {
          id: string
          email: string | null
          full_name: string | null
          avatar_url: string | null
          credits: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email?: string | null
          full_name?: string | null
          avatar_url?: string | null
          credits?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string | null
          full_name?: string | null
          avatar_url?: string | null
          credits?: number
          created_at?: string
          updated_at?: string
        }
      }
      api_costs: {
        Row: {
          id: string
          api_name: string
          cost_per_request: number
          description: string | null
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          api_name: string
          cost_per_request: number
          description?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          api_name?: string
          cost_per_request?: number
          description?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      payment_transactions: {
        Row: {
          id: string
          user_id: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          amount_usd: number
          credits_added: number
          status: string
          created_at: string
          completed_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          amount_usd: number
          credits_added: number
          status?: string
          created_at?: string
          completed_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          amount_usd?: number
          credits_added?: number
          status?: string
          created_at?: string
          completed_at?: string | null
        }
      }
      credit_transactions: {
        Row: {
          id: string
          user_id: string
          api_name: string
          credits_used: number
          request_details: Json | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          api_name: string
          credits_used: number
          request_details?: Json | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          api_name?: string
          credits_used?: number
          request_details?: Json | null
          created_at?: string
        }
      }
      headshots: {
        Row: {
          id: string
          user_id: string
          thumbnail_url: string
          full_image_url: string
          prompt_used: string | null
          credits_used: number
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          thumbnail_url: string
          full_image_url: string
          prompt_used?: string | null
          credits_used?: number
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          thumbnail_url?: string
          full_image_url?: string
          prompt_used?: string | null
          credits_used?: number
          created_at?: string
        }
      }
    }
  }
}

