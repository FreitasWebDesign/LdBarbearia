// Hand-maintained from the confirmed existing Supabase schema and the local
// incremental migration. Regenerate from Supabase once migrations are applied.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      admin_profiles: {
        Row: {
          active: boolean;
          created_at: string;
          full_name: string | null;
          role: "owner" | "admin" | string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          active?: boolean;
          created_at?: string;
          full_name?: string | null;
          role: "owner" | "admin" | string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          full_name?: string | null;
          role?: "owner" | "admin" | string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      appointment_items: {
        Row: {
          appointment_id: string;
          display_order: number;
          duration_minutes: number;
          id: string;
          price_cents: number;
          service_id: string | null;
          service_name: string;
        };
        Insert: {
          appointment_id: string;
          display_order?: number;
          duration_minutes: number;
          id?: string;
          price_cents: number;
          service_id?: string | null;
          service_name: string;
        };
        Update: {
          appointment_id?: string;
          display_order?: number;
          duration_minutes?: number;
          id?: string;
          price_cents?: number;
          service_id?: string | null;
          service_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "appointment_items_appointment_id_fkey";
            columns: ["appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointment_items_service_id_fkey";
            columns: ["service_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["id"];
          },
        ];
      };
      appointments: {
        Row: {
          barber_id: string;
          confirmation_token: string | null;
          created_at: string;
          customer_id: string;
          ends_at: string;
          id: string;
          idempotency_key: string | null;
          notes: string | null;
          public_code: string;
          starts_at: string;
          status: string;
          total_cents: number;
          updated_at: string;
        };
        Insert: {
          barber_id: string;
          confirmation_token?: string | null;
          created_at?: string;
          customer_id: string;
          ends_at: string;
          id?: string;
          idempotency_key?: string | null;
          notes?: string | null;
          public_code: string;
          starts_at: string;
          status: string;
          total_cents: number;
          updated_at?: string;
        };
        Update: {
          barber_id?: string;
          confirmation_token?: string | null;
          created_at?: string;
          customer_id?: string;
          ends_at?: string;
          id?: string;
          idempotency_key?: string | null;
          notes?: string | null;
          public_code?: string;
          starts_at?: string;
          status?: string;
          total_cents?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "appointments_barber_id_fkey";
            columns: ["barber_id"];
            isOneToOne: false;
            referencedRelation: "barbers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointments_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
        ];
      };
      barbers: {
        Row: {
          active: boolean;
          created_at: string;
          id: string;
          name: string;
          timezone: string;
          updated_at: string;
        };
        Insert: {
          active?: boolean;
          created_at?: string;
          id?: string;
          name: string;
          timezone: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          id?: string;
          name?: string;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      booking_settings: {
        Row: {
          barber_id: string | null;
          created_at: string;
          id: number;
          max_advance_days: number;
          min_notice_minutes: number;
          slot_interval_minutes: number;
          timezone: string;
          updated_at: string;
        };
        Insert: {
          barber_id?: string | null;
          created_at?: string;
          id?: number;
          max_advance_days?: number;
          min_notice_minutes?: number;
          slot_interval_minutes?: number;
          timezone?: string;
          updated_at?: string;
        };
        Update: {
          barber_id?: string | null;
          created_at?: string;
          id?: number;
          max_advance_days?: number;
          min_notice_minutes?: number;
          slot_interval_minutes?: number;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "booking_settings_barber_id_fkey";
            columns: ["barber_id"];
            isOneToOne: false;
            referencedRelation: "barbers";
            referencedColumns: ["id"];
          },
        ];
      };
      business_hours: {
        Row: {
          barber_id: string;
          close_time: string;
          display_order: number;
          id: string;
          open_time: string;
          weekday: number;
        };
        Insert: {
          barber_id: string;
          close_time: string;
          display_order?: number;
          id?: string;
          open_time: string;
          weekday: number;
        };
        Update: {
          barber_id?: string;
          close_time?: string;
          display_order?: number;
          id?: string;
          open_time?: string;
          weekday?: number;
        };
        Relationships: [
          {
            foreignKeyName: "business_hours_barber_id_fkey";
            columns: ["barber_id"];
            isOneToOne: false;
            referencedRelation: "barbers";
            referencedColumns: ["id"];
          },
        ];
      };
      customers: {
        Row: {
          created_at: string;
          email: string | null;
          id: string;
          name: string;
          phone: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          email?: string | null;
          id?: string;
          name: string;
          phone: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          id?: string;
          name?: string;
          phone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      schedule_blocks: {
        Row: {
          barber_id: string;
          created_at: string;
          ends_at: string;
          id: string;
          reason: string | null;
          starts_at: string;
        };
        Insert: {
          barber_id: string;
          created_at?: string;
          ends_at: string;
          id?: string;
          reason?: string | null;
          starts_at: string;
        };
        Update: {
          barber_id?: string;
          created_at?: string;
          ends_at?: string;
          id?: string;
          reason?: string | null;
          starts_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "schedule_blocks_barber_id_fkey";
            columns: ["barber_id"];
            isOneToOne: false;
            referencedRelation: "barbers";
            referencedColumns: ["id"];
          },
        ];
      };
      services: {
        Row: {
          active: boolean;
          buffer_minutes: number;
          created_at: string;
          description: string | null;
          display_order: number;
          duration_minutes: number;
          id: string;
          name: string;
          price_cents: number;
          updated_at: string;
        };
        Insert: {
          active?: boolean;
          buffer_minutes?: number;
          created_at?: string;
          description?: string | null;
          display_order?: number;
          duration_minutes: number;
          id?: string;
          name: string;
          price_cents: number;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          buffer_minutes?: number;
          created_at?: string;
          description?: string | null;
          display_order?: number;
          duration_minutes?: number;
          id?: string;
          name?: string;
          price_cents?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_public_appointment: {
        Args: {
          p_customer_name: string;
          p_email: string | null;
          p_idempotency_key: string;
          p_notes: string | null;
          p_phone: string;
          p_service_ids: string[];
          p_starts_at: string;
        };
        Returns: {
          confirmation_token: string;
          ends_at: string;
          public_code: string;
          starts_at: string;
          status: string;
          total_cents: number;
        }[];
      };
      get_available_dates: {
        Args: { p_from: string; p_service_ids: string[]; p_to: string };
        Returns: { available_date: string }[];
      };
      get_available_slots: {
        Args: { p_date: string; p_service_ids: string[] };
        Returns: { ends_at: string; starts_at: string }[];
      };
      get_public_booking_context: {
        Args: Record<string, never>;
        Returns: { max_advance_days: number; timezone: string }[];
      };
      get_public_confirmation: {
        Args: { p_confirmation_token: string };
        Returns: {
          customer_name: string;
          ends_at: string;
          public_code: string;
          service_names: string[];
          starts_at: string;
          status: string;
          total_cents: number;
        }[];
      };
      reschedule_admin_appointment: {
        Args: { p_appointment_id: string; p_starts_at: string };
        Returns: { ends_at: string; starts_at: string }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type AppointmentRow = Database["public"]["Tables"]["appointments"]["Row"];
export type ServiceRow = Database["public"]["Tables"]["services"]["Row"];
