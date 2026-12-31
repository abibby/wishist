package migrations

import (
	"gosalusa.com/database/migrate"
	"gosalusa.com/database/schema"
)

func init() {
	migrations.Add(&migrate.Migration{
		Name: "20261224_070308-Circle",
		Up: schema.Create("circles", func(table *schema.Blueprint) {
			table.DateTime("created_at")
			table.DateTime("updated_at")
			table.DateTime("deleted_at").Nullable()
			table.Int("id").Primary().AutoIncrement()
			table.String("name")
		}),
		Down: schema.DropIfExists("circles"),
	})
}
