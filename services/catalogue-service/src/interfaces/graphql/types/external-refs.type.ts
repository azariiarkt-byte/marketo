import { ObjectType, Field, ID, Directive } from '@nestjs/graphql';

// Ces deux types ne déclarent QUE le champ "id" : ce sont des références vers
// des entités possédées par auth-service. Même @key(fields: "id") + même nom
// que dans auth-service => Apollo fusionne les deux au niveau du supergraph.
// La gateway va chercher les autres champs (email, name...) directement
// dans auth-service quand le client les demande.

@ObjectType('User')
@Directive('@key(fields: "id")')
export class UserRef {
  @Field(() => ID)
  id: string;
}

@ObjectType('Store')
@Directive('@key(fields: "id")')
export class StoreRef {
  @Field(() => ID)
  id: string;
}
