// This file was auto-generated. Do not edit.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      ai_calls: {
        Row: {
          cost_usd: number | null
          created_at: string
          id: string
          input_tokens: number | null
          model: string
          output_tokens: number | null
          reserved_usd: number
          submission_id: string
        }
        Insert: {
          cost_usd?: number | null
          created_at?: string
          id?: string
          input_tokens?: number | null
          model: string
          output_tokens?: number | null
          reserved_usd: number
          submission_id: string
        }
        Update: {
          cost_usd?: number | null
          created_at?: string
          id?: string
          input_tokens?: number | null
          model?: string
          output_tokens?: number | null
          reserved_usd?: number
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_calls_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      apps: {
        Row: {
          created_at: string
          data_level: string
          description: string
          id: string
          live_url: string | null
          live_version: number | null
          name: string
          owner_id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          data_level: string
          description?: string
          id?: string
          live_url?: string | null
          live_version?: number | null
          name: string
          owner_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data_level?: string
          description?: string
          id?: string
          live_url?: string | null
          live_version?: number | null
          name?: string
          owner_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "apps_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["user_id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          actor_name: string
          app_id: string | null
          app_name: string | null
          at: string
          details: Json
          hash: string
          prev_hash: string
          seq: number
        }
        Insert: {
          action: string
          actor_id?: string | null
          actor_name: string
          app_id?: string | null
          app_name?: string | null
          at: string
          details?: Json
          hash: string
          prev_hash: string
          seq: number
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_name?: string
          app_id?: string | null
          app_name?: string | null
          at?: string
          details?: Json
          hash?: string
          prev_hash?: string
          seq?: number
        }
        Relationships: []
      }
      decisions: {
        Row: {
          decided_at: string
          decided_by: string
          id: string
          is_exception: boolean
          outcome: string
          reason: string
          review_id: string
          source_sha256: string
        }
        Insert: {
          decided_at?: string
          decided_by: string
          id?: string
          is_exception?: boolean
          outcome: string
          reason: string
          review_id: string
          source_sha256: string
        }
        Update: {
          decided_at?: string
          decided_by?: string
          id?: string
          is_exception?: boolean
          outcome?: string
          reason?: string
          review_id?: string
          source_sha256?: string
        }
        Relationships: [
          {
            foreignKeyName: "decisions_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "decisions_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: true
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      deployments: {
        Row: {
          amplify_app: string | null
          amplify_deployment_id: string | null
          app_id: string
          created_at: string
          decision_id: string
          error: string | null
          error_localized: Json | null
          finished_at: string | null
          id: string
          lease_until: string | null
          mode: string
          requested_by: string
          source_sha256: string
          status: string
          updated_at: string
          url: string | null
        }
        Insert: {
          amplify_app?: string | null
          amplify_deployment_id?: string | null
          app_id: string
          created_at?: string
          decision_id: string
          error?: string | null
          error_localized?: Json | null
          finished_at?: string | null
          id?: string
          lease_until?: string | null
          mode: string
          requested_by: string
          source_sha256: string
          status?: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          amplify_app?: string | null
          amplify_deployment_id?: string | null
          app_id?: string
          created_at?: string
          decision_id?: string
          error?: string | null
          error_localized?: Json | null
          finished_at?: string | null
          id?: string
          lease_until?: string | null
          mode?: string
          requested_by?: string
          source_sha256?: string
          status?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deployments_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "apps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deployments_decision_id_fkey"
            columns: ["decision_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deployments_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["user_id"]
          },
        ]
      }
      findings: {
        Row: {
          detail: string
          evidence: string | null
          file_path: string | null
          fix: Json | null
          id: number
          line: number | null
          localized: Json | null
          points: number
          review_id: string
          rule_id: string
          severity: string
          source: string
          suggestion: string
          title: string
        }
        Insert: {
          detail: string
          evidence?: string | null
          file_path?: string | null
          fix?: Json | null
          id?: never
          line?: number | null
          localized?: Json | null
          points?: number
          review_id: string
          rule_id: string
          severity: string
          source: string
          suggestion: string
          title: string
        }
        Update: {
          detail?: string
          evidence?: string | null
          file_path?: string | null
          fix?: Json | null
          id?: never
          line?: number | null
          localized?: Json | null
          points?: number
          review_id?: string
          rule_id?: string
          severity?: string
          source?: string
          suggestion?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "findings_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          created_at: string
          display_name: string
          email: string
          role: string
          user_id: string
        }
        Insert: {
          created_at?: string
          display_name: string
          email: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          email?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          ai_mode: string
          ai_model: string | null
          ai_status: string
          ai_summary: string
          ai_summary_localized: Json | null
          created_at: string
          engine_version: string
          files_reviewed: number
          files_skipped: number
          id: string
          risk_band: string
          risk_score: number
          submission_id: string
        }
        Insert: {
          ai_mode: string
          ai_model?: string | null
          ai_status: string
          ai_summary?: string
          ai_summary_localized?: Json | null
          created_at?: string
          engine_version: string
          files_reviewed: number
          files_skipped: number
          id?: string
          risk_band: string
          risk_score: number
          submission_id: string
        }
        Update: {
          ai_mode?: string
          ai_model?: string | null
          ai_status?: string
          ai_summary?: string
          ai_summary_localized?: Json | null
          created_at?: string
          engine_version?: string
          files_reviewed?: number
          files_skipped?: number
          id?: string
          risk_band?: string
          risk_score?: number
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      spans: {
        Row: {
          attributes: Json
          ended_at: string | null
          error_code: string | null
          id: string
          name: string
          started_at: string
          status: string
          trace_id: string
        }
        Insert: {
          attributes?: Json
          ended_at?: string | null
          error_code?: string | null
          id: string
          name: string
          started_at: string
          status?: string
          trace_id: string
        }
        Update: {
          attributes?: Json
          ended_at?: string | null
          error_code?: string | null
          id?: string
          name?: string
          started_at?: string
          status?: string
          trace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spans_trace_id_fkey"
            columns: ["trace_id"]
            isOneToOne: false
            referencedRelation: "traces"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_archives: {
        Row: {
          archive: string
          submission_id: string
        }
        Insert: {
          archive: string
          submission_id: string
        }
        Update: {
          archive?: string
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_archives_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      submissions: {
        Row: {
          app_id: string
          commit_sha: string | null
          created_at: string
          id: string
          source_bytes: number
          source_label: string
          source_sha256: string
          source_type: string
          submitted_by: string
          version: number
        }
        Insert: {
          app_id: string
          commit_sha?: string | null
          created_at?: string
          id?: string
          source_bytes: number
          source_label: string
          source_sha256: string
          source_type: string
          submitted_by: string
          version: number
        }
        Update: {
          app_id?: string
          commit_sha?: string | null
          created_at?: string
          id?: string
          source_bytes?: number
          source_label?: string
          source_sha256?: string
          source_type?: string
          submitted_by?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "submissions_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "apps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["user_id"]
          },
        ]
      }
      traces: {
        Row: {
          app_id: string
          attributes: Json
          deployment_id: string | null
          duration_ms: number | null
          ended_at: string | null
          error_code: string | null
          id: string
          kind: string
          started_at: string
          status: string
          submission_id: string | null
        }
        Insert: {
          app_id: string
          attributes?: Json
          deployment_id?: string | null
          duration_ms?: number | null
          ended_at?: string | null
          error_code?: string | null
          id?: string
          kind: string
          started_at?: string
          status?: string
          submission_id?: string | null
        }
        Update: {
          app_id?: string
          attributes?: Json
          deployment_id?: string | null
          duration_ms?: number | null
          ended_at?: string | null
          error_code?: string | null
          id?: string
          kind?: string
          started_at?: string
          status?: string
          submission_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "traces_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "apps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "traces_deployment_id_fkey"
            columns: ["deployment_id"]
            isOneToOne: true
            referencedRelation: "deployments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "traces_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      trace_stats: {
        Args: { p_app?: string; p_bucket: string; p_from: string }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalAmplify">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
