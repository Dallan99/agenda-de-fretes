export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      clientes: {
        Row: {
          ativo: boolean
          atualizado_em: string
          cidade: string | null
          cnpj: string | null
          condicoes_comerciais: string | null
          contato_nome: string | null
          criado_em: string
          criado_por: string | null
          email: string | null
          endereco: string | null
          id: string
          nome_fantasia: string | null
          prazo_pagamento_dias: number
          razao_social: string
          telefone: string | null
          uf: string | null
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          cidade?: string | null
          cnpj?: string | null
          condicoes_comerciais?: string | null
          contato_nome?: string | null
          criado_em?: string
          criado_por?: string | null
          email?: string | null
          endereco?: string | null
          id?: string
          nome_fantasia?: string | null
          prazo_pagamento_dias?: number
          razao_social: string
          telefone?: string | null
          uf?: string | null
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          cidade?: string | null
          cnpj?: string | null
          condicoes_comerciais?: string | null
          contato_nome?: string | null
          criado_em?: string
          criado_por?: string | null
          email?: string | null
          endereco?: string | null
          id?: string
          nome_fantasia?: string | null
          prazo_pagamento_dias?: number
          razao_social?: string
          telefone?: string | null
          uf?: string | null
        }
        Relationships: []
      }
      contatos: {
        Row: {
          ativo: boolean
          atualizado_em: string
          atualizado_por: string | null
          cidade_regiao: string | null
          criado_em: string
          criado_por: string | null
          empresa: string | null
          id: string
          modais: string[]
          nome: string
          observacao: string | null
          telefone: string | null
          uf: string | null
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          cidade_regiao?: string | null
          criado_em?: string
          criado_por?: string | null
          empresa?: string | null
          id?: string
          modais?: string[]
          nome: string
          observacao?: string | null
          telefone?: string | null
          uf?: string | null
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          atualizado_por?: string | null
          cidade_regiao?: string | null
          criado_em?: string
          criado_por?: string | null
          empresa?: string | null
          id?: string
          modais?: string[]
          nome?: string
          observacao?: string | null
          telefone?: string | null
          uf?: string | null
        }
        Relationships: []
      }
      fretes: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          cliente_id: string | null
          codigo: string
          condicoes_carregamento: string | null
          condicoes_pagamento: string | null
          criado_em: string
          criado_por: string | null
          data_carregamento: string | null
          destino: string
          destino_uf: string | null
          distancia_km: number | null
          endereco_carregamento: string | null
          endereco_entrega: string | null
          hora_carregamento: string | null
          id: string
          margem: number | null
          observacoes: string | null
          origem: string
          origem_uf: string | null
          qtd_veiculos: number
          responsavel_id: string | null
          status: string
          tipo_carga: string | null
          tipo_veiculo: string
          valor_cliente: number
          valor_transportador: number
        }
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          cliente_id?: string | null
          codigo?: string
          condicoes_carregamento?: string | null
          condicoes_pagamento?: string | null
          criado_em?: string
          criado_por?: string | null
          data_carregamento?: string | null
          destino: string
          destino_uf?: string | null
          distancia_km?: number | null
          endereco_carregamento?: string | null
          endereco_entrega?: string | null
          hora_carregamento?: string | null
          id?: string
          margem?: number | null
          observacoes?: string | null
          origem: string
          origem_uf?: string | null
          qtd_veiculos?: number
          responsavel_id?: string | null
          status?: string
          tipo_carga?: string | null
          tipo_veiculo: string
          valor_cliente?: number
          valor_transportador?: number
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          cliente_id?: string | null
          codigo?: string
          condicoes_carregamento?: string | null
          condicoes_pagamento?: string | null
          criado_em?: string
          criado_por?: string | null
          data_carregamento?: string | null
          destino?: string
          destino_uf?: string | null
          distancia_km?: number | null
          endereco_carregamento?: string | null
          endereco_entrega?: string | null
          hora_carregamento?: string | null
          id?: string
          margem?: number | null
          observacoes?: string | null
          origem?: string
          origem_uf?: string | null
          qtd_veiculos?: number
          responsavel_id?: string | null
          status?: string
          tipo_carga?: string | null
          tipo_veiculo?: string
          valor_cliente?: number
          valor_transportador?: number
        }
        Relationships: [
          {
            foreignKeyName: "fretes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      historico_alteracoes: {
        Row: {
          acao: string
          criado_em: string
          dados: Json | null
          id: number
          registro_id: string
          tabela: string
          usuario_id: string | null
        }
        Insert: {
          acao: string
          criado_em?: string
          dados?: Json | null
          id?: never
          registro_id: string
          tabela: string
          usuario_id?: string | null
        }
        Update: {
          acao?: string
          criado_em?: string
          dados?: Json | null
          id?: never
          registro_id?: string
          tabela?: string
          usuario_id?: string | null
        }
        Relationships: []
      }
      mensagens_usuario: {
        Row: {
          atualizado_em: string
          texto: string
          user_id: string
        }
        Insert: {
          atualizado_em?: string
          texto?: string
          user_id: string
        }
        Update: {
          atualizado_em?: string
          texto?: string
          user_id?: string
        }
        Relationships: []
      }
      modelos_mensagem: {
        Row: {
          criado_em: string
          id: string
          nome: string
          texto: string
          user_id: string
        }
        Insert: {
          criado_em?: string
          id?: string
          nome: string
          texto: string
          user_id?: string
        }
        Update: {
          criado_em?: string
          id?: string
          nome?: string
          texto?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          id: string
          nome: string | null
        }
        Insert: {
          created_at?: string
          email?: string | null
          id: string
          nome?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          nome?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Tables: {
      transportadores: {
        Row: { id:string; tipo_pessoa:string; documento:string; razao_social:string; nome_fantasia:string|null; contato_id:string|null; telefone:string|null; email:string|null; endereco:string|null; cidade:string|null; uf:string|null; ativo:boolean; criado_por:string|null; criado_em:string; atualizado_por:string|null; atualizado_em:string }
        Insert: { id?:string; tipo_pessoa?:string; documento:string; razao_social:string; nome_fantasia?:string|null; contato_id?:string|null; telefone?:string|null; email?:string|null; endereco?:string|null; cidade?:string|null; uf?:string|null; ativo?:boolean; criado_por?:string|null; criado_em?:string; atualizado_por?:string|null; atualizado_em?:string }
        Update: { id?:string; tipo_pessoa?:string; documento?:string; razao_social?:string; nome_fantasia?:string|null; contato_id?:string|null; telefone?:string|null; email?:string|null; endereco?:string|null; cidade?:string|null; uf?:string|null; ativo?:boolean; criado_por?:string|null; criado_em?:string; atualizado_por?:string|null; atualizado_em?:string }
        Relationships: []
      }
      motoristas: {
        Row: { id:string; nome:string; cpf:string; cnh:string; categoria_cnh:string; validade_cnh:string; transportador_id:string|null; telefone:string|null; status:string; criado_por:string|null; criado_em:string; atualizado_por:string|null; atualizado_em:string }
        Insert: { id?:string; nome:string; cpf:string; cnh:string; categoria_cnh:string; validade_cnh:string; transportador_id?:string|null; telefone?:string|null; status?:string; criado_por?:string|null; criado_em?:string; atualizado_por?:string|null; atualizado_em?:string }
        Update: { id?:string; nome?:string; cpf?:string; cnh?:string; categoria_cnh?:string; validade_cnh?:string; transportador_id?:string|null; telefone?:string|null; status?:string; criado_por?:string|null; criado_em?:string; atualizado_por?:string|null; atualizado_em?:string }
        Relationships: [{ foreignKeyName:"motoristas_transportador_id_fkey"; columns:["transportador_id"]; isOneToOne:false; referencedRelation:"transportadores"; referencedColumns:["id"] }]
      }
      veiculos: {
        Row: { id:string; placa:string; renavam:string|null; modelo:string; tipo_veiculo:string; capacidade_kg:number|null; ano:number|null; transportador_id:string|null; status:string; criado_por:string|null; criado_em:string; atualizado_por:string|null; atualizado_em:string }
        Insert: { id?:string; placa:string; renavam?:string|null; modelo:string; tipo_veiculo:string; capacidade_kg?:number|null; ano?:number|null; transportador_id?:string|null; status?:string; criado_por?:string|null; criado_em?:string; atualizado_por?:string|null; atualizado_em?:string }
        Update: { id?:string; placa?:string; renavam?:string|null; modelo?:string; tipo_veiculo?:string; capacidade_kg?:number|null; ano?:number|null; transportador_id?:string|null; status?:string; criado_por?:string|null; criado_em?:string; atualizado_por?:string|null; atualizado_em?:string }
        Relationships: [{ foreignKeyName:"veiculos_transportador_id_fkey"; columns:["transportador_id"]; isOneToOne:false; referencedRelation:"transportadores"; referencedColumns:["id"] }]
      }
      documentos: {
        Row: { id:string; entidade_tipo:string; entidade_id:string; nome:string; storage_path:string; validade:string|null; enviado_por:string|null; criado_em:string }
        Insert: { id?:string; entidade_tipo:string; entidade_id:string; nome:string; storage_path:string; validade?:string|null; enviado_por?:string|null; criado_em?:string }
        Update: { id?:string; entidade_tipo?:string; entidade_id?:string; nome?:string; storage_path?:string; validade?:string|null; enviado_por?:string|null; criado_em?:string }
        Relationships: []
      }
      fretes_mural: {
        Row: { id:string; frete_id:string; slug:string; telefone_contato:string|null; logo_url:string|null; ativo:boolean; publicado_em:string; criado_por:string|null; criado_em:string; atualizado_por:string|null; atualizado_em:string }
        Insert: { id?:string; frete_id:string; slug?:string; telefone_contato?:string|null; logo_url?:string|null; ativo?:boolean; publicado_em?:string; criado_por?:string|null; criado_em?:string; atualizado_por?:string|null; atualizado_em?:string }
        Update: { id?:string; frete_id?:string; slug?:string; telefone_contato?:string|null; logo_url?:string|null; ativo?:boolean; publicado_em?:string; criado_por?:string|null; criado_em?:string; atualizado_por?:string|null; atualizado_em?:string }
        Relationships: [{ foreignKeyName:"fretes_mural_frete_id_fkey"; columns:["frete_id"]; isOneToOne:true; referencedRelation:"fretes"; referencedColumns:["id"] }]
      }
    }\n    Views: {
      [_ in never]: never
    }
    Functions: {
      frete_publico: {
        Args: { _id: string }
        Returns: {
          codigo: string
          condicoes_carregamento: string
          condicoes_pagamento: string
          data_carregamento: string
          destino: string
          destino_uf: string
          hora_carregamento: string
          origem: string
          origem_uf: string
          qtd_veiculos: number
          status: string
          tipo_carga: string
          tipo_veiculo: string
          valor_transportador: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "operador"
        | "diretoria"
        | "comercial"
        | "operacional"
        | "financeiro"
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
    Enums: {
      app_role: [
        "admin",
        "operador",
        "diretoria",
        "comercial",
        "operacional",
        "financeiro",
      ],
    },
  },
} as const
