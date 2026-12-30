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
      attachments: {
        Row: {
          attempts: number
          content_type: string
          created_at: string
          id: string
          message_id: string | null
          owner_id: string
          source_url: string
          status: string
          storage_path: string | null
          unclassified_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          content_type: string
          created_at?: string
          id?: string
          message_id?: string | null
          owner_id: string
          source_url: string
          status?: string
          storage_path?: string | null
          unclassified_message_id?: string | null
        }
        Update: {
          attempts?: number
          content_type?: string
          created_at?: string
          id?: string
          message_id?: string | null
          owner_id?: string
          source_url?: string
          status?: string
          storage_path?: string | null
          unclassified_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attachments_owner_id_fkey"
            columns: ["owner_id"]
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_owner_id_message_id_fkey"
            columns: ["owner_id", "message_id"]
            referencedRelation: "messages"
            referencedColumns: ["owner_id", "id"]
          },
          {
            foreignKeyName: "attachments_owner_id_unclassified_message_id_fkey"
            columns: ["owner_id", "unclassified_message_id"]
            referencedRelation: "unclassified_messages"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      buildings: {
        Row: {
          address: string
          created_at: string
          id: string
          name: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          created_at?: string
          id?: string
          name: string
          owner_id?: string
        }
        Update: {
          address?: string
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildings_owner_id_fkey"
            columns: ["owner_id"]
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
        ]
      }
      inbound_sms_log: {
        Row: {
          received_at: string
          twilio_sid: string
        }
        ComputedFields: never
        Insert: {
          received_at?: string
          twilio_sid: string
        }
        Update: {
          received_at?: string
          twilio_sid?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          author: string
          body: string
          created_at: string
          direction: string
          error_code: string | null
          id: string
          owner_id: string
          request_id: string | null
          status: string
          tenant_id: string
          twilio_sid: string | null
        }
        ComputedFields: never
        Insert: {
          author: string
          body?: string
          created_at?: string
          direction: string
          error_code?: string | null
          id?: string
          owner_id: string
          request_id?: string | null
          status: string
          tenant_id: string
          twilio_sid?: string | null
        }
        Update: {
          author?: string
          body?: string
          created_at?: string
          direction?: string
          error_code?: string | null
          id?: string
          owner_id?: string
          request_id?: string | null
          status?: string
          tenant_id?: string
          twilio_sid?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_owner_id_fkey"
            columns: ["owner_id"]
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_owner_id_tenant_id_fkey"
            columns: ["owner_id", "tenant_id"]
            referencedRelation: "tenants"
            referencedColumns: ["owner_id", "id"]
          },
          {
            foreignKeyName: "messages_owner_id_tenant_id_request_id_fkey"
            columns: ["owner_id", "tenant_id", "request_id"]
            referencedRelation: "requests"
            referencedColumns: ["owner_id", "tenant_id", "id"]
          },
        ]
      }
      owner_notifications: {
        Row: {
          created_at: string
          error_code: string | null
          id: string
          kind: string
          owner_id: string
          request_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_code?: string | null
          id?: string
          kind: string
          owner_id: string
          request_id?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          error_code?: string | null
          id?: string
          kind?: string
          owner_id?: string
          request_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "owner_notifications_owner_id_fkey"
            columns: ["owner_id"]
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "owner_notifications_owner_id_request_id_fkey"
            columns: ["owner_id", "request_id"]
            referencedRelation: "requests"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      owners: {
        Row: {
          created_at: string
          full_name: string
          id: string
          notification_phone: string | null
          sms_number: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string
          id: string
          notification_phone?: string | null
          sms_number?: string | null
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          notification_phone?: string | null
          sms_number?: string | null
        }
        Relationships: []
      }
      receipts: {
        Row: {
          amount_cents: number
          building_id: string
          category: string
          created_at: string
          description: string
          id: string
          owner_id: string
          request_id: string | null
          spent_on: string
          storage_path: string | null
          vendor: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          building_id: string
          category: string
          created_at?: string
          description?: string
          id?: string
          owner_id?: string
          request_id?: string | null
          spent_on: string
          storage_path?: string | null
          vendor?: string
        }
        Update: {
          amount_cents?: number
          building_id?: string
          category?: string
          created_at?: string
          description?: string
          id?: string
          owner_id?: string
          request_id?: string | null
          spent_on?: string
          storage_path?: string | null
          vendor?: string
        }
        Relationships: [
          {
            foreignKeyName: "receipts_owner_id_building_id_fkey"
            columns: ["owner_id", "building_id"]
            referencedRelation: "buildings"
            referencedColumns: ["owner_id", "id"]
          },
          {
            foreignKeyName: "receipts_owner_id_fkey"
            columns: ["owner_id"]
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipts_owner_id_request_id_fkey"
            columns: ["owner_id", "request_id"]
            referencedRelation: "requests"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      request_events: {
        Row: {
          created_at: string
          id: string
          kind: string
          new_value: string | null
          old_value: string | null
          owner_id: string
          request_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          new_value?: string | null
          old_value?: string | null
          owner_id: string
          request_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          new_value?: string | null
          old_value?: string | null
          owner_id?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "request_events_owner_id_fkey"
            columns: ["owner_id"]
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_events_owner_id_request_id_fkey"
            columns: ["owner_id", "request_id"]
            referencedRelation: "requests"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      requests: {
        Row: {
          created_at: string
          id: string
          notes: string
          owner_id: string
          resolved_at: string | null
          status: string
          tenant_id: string
          title: string
          unit_id: string
          updated_at: string
          urgency: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string
          owner_id: string
          resolved_at?: string | null
          status?: string
          tenant_id: string
          title: string
          unit_id: string
          updated_at?: string
          urgency?: string
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string
          owner_id?: string
          resolved_at?: string | null
          status?: string
          tenant_id?: string
          title?: string
          unit_id?: string
          updated_at?: string
          urgency?: string
        }
        Relationships: [
          {
            foreignKeyName: "requests_owner_id_fkey"
            columns: ["owner_id"]
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_owner_id_tenant_id_fkey"
            columns: ["owner_id", "tenant_id"]
            referencedRelation: "tenants"
            referencedColumns: ["owner_id", "id"]
          },
          {
            foreignKeyName: "requests_owner_id_unit_id_fkey"
            columns: ["owner_id", "unit_id"]
            referencedRelation: "units"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      sms_opt_outs: {
        Row: {
          created_at: string
          owner_id: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          owner_id: string
          phone: string
        }
        Update: {
          created_at?: string
          owner_id?: string
          phone?: string
        }
        Relationships: [
          {
            foreignKeyName: "sms_opt_outs_owner_id_fkey"
            columns: ["owner_id"]
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_dialogs: {
        Row: {
          created_at: string
          options: string[]
          owner_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          options: string[]
          owner_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          options?: string[]
          owner_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_dialogs_owner_id_fkey"
            columns: ["owner_id"]
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_dialogs_owner_id_tenant_id_fkey"
            columns: ["owner_id", "tenant_id"]
            referencedRelation: "tenants"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      tenants: {
        Row: {
          active: boolean
          created_at: string
          full_name: string
          id: string
          owner_id: string
          phone: string
          unit_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          full_name: string
          id?: string
          owner_id?: string
          phone: string
          unit_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          full_name?: string
          id?: string
          owner_id?: string
          phone?: string
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenants_owner_id_fkey"
            columns: ["owner_id"]
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenants_owner_id_unit_id_fkey"
            columns: ["owner_id", "unit_id"]
            referencedRelation: "units"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      unclassified_messages: {
        Row: {
          body: string
          created_at: string
          from_phone: string
          id: string
          message_id: string | null
          owner_id: string | null
          status: string
          to_phone: string
          twilio_sid: string
          urgency: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          from_phone: string
          id?: string
          message_id?: string | null
          owner_id?: string | null
          status?: string
          to_phone: string
          twilio_sid: string
          urgency?: string
        }
        Update: {
          body?: string
          created_at?: string
          from_phone?: string
          id?: string
          message_id?: string | null
          owner_id?: string | null
          status?: string
          to_phone?: string
          twilio_sid?: string
          urgency?: string
        }
        Relationships: [
          {
            foreignKeyName: "unclassified_messages_owner_id_fkey"
            columns: ["owner_id"]
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unclassified_messages_owner_id_message_id_fkey"
            columns: ["owner_id", "message_id"]
            referencedRelation: "messages"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      units: {
        Row: {
          building_id: string
          created_at: string
          id: string
          label: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          building_id: string
          created_at?: string
          id?: string
          label: string
          owner_id?: string
        }
        Update: {
          building_id?: string
          created_at?: string
          id?: string
          label?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "units_owner_id_building_id_fkey"
            columns: ["owner_id", "building_id"]
            referencedRelation: "buildings"
            referencedColumns: ["owner_id", "id"]
          },
          {
            foreignKeyName: "units_owner_id_fkey"
            columns: ["owner_id"]
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      assign_pending_messages: {
        Args: { p_request_id?: string; p_tenant_id: string }
        Returns: string
      }
      classify_message: {
        Args: {
          p_request_id?: string
          p_tenant_id: string
          p_unclassified_id: string
        }
        Returns: string
      }
      dismiss_message: {
        Args: { p_unclassified_id: string }
        Returns: undefined
      }
      process_inbound_sms: {
        Args: {
          p_body: string
          p_choice?: number
          p_from: string
          p_is_emergency?: boolean
          p_kind?: string
          p_media?: Json
          p_message_sid: string
          p_to: string
        }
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

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
