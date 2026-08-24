export const ADMIN_CATEGORIES_QUERY = /* GraphQL */ `
  query AdminCategories {
    adminCategories {
      id
      name
      slug
      icon
      parentId
      productCount
    }
  }
`;

export const CREATE_CATEGORY_MUTATION = /* GraphQL */ `
  mutation CreateCategory($input: CreateCategoryInput!) {
    createCategory(input: $input) {
      id
    }
  }
`;

export const UPDATE_CATEGORY_MUTATION = /* GraphQL */ `
  mutation UpdateCategory($id: ID!, $input: UpdateCategoryInput!) {
    updateCategory(id: $id, input: $input) {
      id
    }
  }
`;

export const DELETE_CATEGORY_MUTATION = /* GraphQL */ `
  mutation DeleteCategory($id: ID!) {
    deleteCategory(id: $id)
  }
`;

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  parentId: string | null;
  productCount: number;
}
