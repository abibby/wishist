package migrations

import (
	"gosalusa.com/database/migrate"
	"gosalusa.com/database/schema"
)

func init() {
	migrations.Add(&migrate.Migration{
		Name: "20261224_070309-UserCircle",
		Up: schema.Create("user_circles", func(table *schema.Blueprint) {
			table.DateTime("created_at")
			table.DateTime("updated_at")
			table.DateTime("deleted_at").Nullable()
			table.Int("user_id")
			table.Int("circle_id")
			table.String("role")
			table.PrimaryKey("user_id", "circle_id")
		}),
		Down: schema.DropIfExists("user_circles"),
	})
}
