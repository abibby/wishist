package controller

import (
	"context"
	"database/sql"
	"fmt"
	"strings"

	"abibby.com/wishist/db"
	"github.com/jmoiron/sqlx"
	"gosalusa.com/database"
	"gosalusa.com/database/builder"
	"gosalusa.com/database/model"
	"gosalusa.com/database/model/mixins"
	"gosalusa.com/request"
)

type CircleCreateRequest struct {
	Name string `json:"name" validate:"required"`

	Ctx    context.Context `inject:""`
	Update database.Update `inject:""`
}

type CircleCreateResponse *db.Circle

var CircleCreate = request.Handler(func(r *CircleCreateRequest) (CircleCreateResponse, error) {
	circle := &db.Circle{Name: r.Name}
	uid := mustUserID(r.Ctx)

	err := r.Update(func(tx *sqlx.Tx) error {
		err := model.SaveContext(r.Ctx, tx, circle)
		if err != nil {
			return err
		}

		err = model.SaveContext(r.Ctx, tx, &db.UserCircle{
			UserID:   uid,
			CircleID: circle.ID,
			Role:     "admin",
		})
		if err != nil {
			return err
		}

		return builder.LoadContext(r.Ctx, tx, circle, "UserCircles.User")
	})
	if err != nil {
		return nil, err
	}

	return CircleCreateResponse(circle), nil
})

type CircleListRequest struct {
	ID int `query:"id"`

	Ctx  context.Context `inject:""`
	Read database.Read   `inject:""`
}

type CircleListResponse []*db.Circle

var CircleList = request.Handler(func(r *CircleListRequest) (CircleListResponse, error) {
	circles := []*db.Circle{}
	uid := mustUserID(r.Ctx)

	err := r.Read(func(tx *sqlx.Tx) error {
		q := db.CircleQuery(r.Ctx).
			WhereHas("UserCircles", func(q *builder.Builder) *builder.Builder {
				return q.Where("user_id", "=", uid)
			}).
			With("UserCircles.User")

		if r.ID != 0 {
			q = q.Where("id", "=", r.ID)
		}

		c, err := q.Get(tx)
		if err != nil {
			return err
		}
		circles = c

		return nil
	})
	if err != nil {
		return nil, err
	}

	if len(circles) > 0 {
		userIDs := []any{}
		for _, c := range circles {
			userCircles, ok := c.UserCircles.Value()
			if ok {
				for _, uc := range userCircles {
					user, ok := uc.User.Value()
					if ok {
						userIDs = append(userIDs, user.ID)
					}
				}
			}
		}

		latestUpdates := []struct {
			UserID        int            `db:"id"`
			LatestUpdated sql.NullString `db:"latest_updated"`
		}{}
		if len(userIDs) > 0 {
			err := r.Read(func(tx *sqlx.Tx) error {
				return db.UserQuery(r.Ctx).
					Select("users.id").
					AddSelectSubquery(
						db.ItemQuery(r.Ctx).
							Select("items.updated_at").
							WhereColumn("items.user_id", "=", "users.id").
							OrderByDesc("items.updated_at").
							WithoutGlobalScope(mixins.SoftDeleteScope).
							Limit(1),
						"latest_updated",
					).
					WhereIn("users.id", userIDs).
					Load(tx, &latestUpdates)
			})
			if err != nil {
				return nil, err
			}
		}

		latestUpdatedByUser := make(map[int]*string, len(latestUpdates))
		for _, latestUpdate := range latestUpdates {
			if latestUpdate.LatestUpdated.Valid {
				latestUpdatedByUser[latestUpdate.UserID] = &latestUpdate.LatestUpdated.String
			}
		}
		for _, c := range circles {
			userCircles, ok := c.UserCircles.Value()
			if !ok {
				continue
			}
			for _, userCircle := range userCircles {
				user, ok := userCircle.User.Value()
				if !ok {
					continue
				}
				user.LatestUpdated = latestUpdatedByUser[user.ID]
			}
		}
	}

	return CircleListResponse(circles), nil
})

type CircleUpdateRequest struct {
	ID   int    `json:"id" validate:"required"`
	Name string `json:"name" validate:"required"`

	Ctx    context.Context `inject:""`
	Update database.Update `inject:""`
}

type CircleUpdateResponse *db.Circle

var CircleUpdate = request.Handler(func(r *CircleUpdateRequest) (CircleUpdateResponse, error) {
	uid := mustUserID(r.Ctx)
	var circle *db.Circle
	err := r.Update(func(tx *sqlx.Tx) error {
		var err error
		circle, err = db.CircleQuery(r.Ctx).
			Where("id", "=", r.ID).
			WhereHas("UserCircles", func(q *builder.Builder) *builder.Builder {
				return q.Where("user_id", "=", uid).Where("role", "=", "admin")
			}).First(tx)
		if err != nil {
			if err == sql.ErrNoRows {
				return request.NewHTTPError(fmt.Errorf("circle not found"), 404)
			}
			return err
		}

		circle.Name = r.Name
		return model.SaveContext(r.Ctx, tx, circle)
	})
	if err != nil {
		return nil, err
	}
	return CircleUpdateResponse(circle), nil
})

type CircleDeleteRequest struct {
	ID int `json:"id" validate:"required"`

	Ctx    context.Context `inject:""`
	Update database.Update `inject:""`
}

type CircleDeleteResponse struct {
	Success bool `json:"success"`
}

var CircleDelete = request.Handler(func(r *CircleDeleteRequest) (*CircleDeleteResponse, error) {
	uid := mustUserID(r.Ctx)
	err := r.Update(func(tx *sqlx.Tx) error {
		circle, err := db.CircleQuery(r.Ctx).
			Where("id", "=", r.ID).
			WhereHas("UserCircles", func(q *builder.Builder) *builder.Builder {
				return q.Where("user_id", "=", uid).Where("role", "=", "admin")
			}).First(tx)
		if err == sql.ErrNoRows || circle == nil {
			return request.NewHTTPError(fmt.Errorf("circle not found"), 404)
		}
		if err != nil {
			return err
		}

		if err := db.UserCircleQuery(r.Ctx).
			Where("circle_id", "=", circle.ID).
			Delete(tx); err != nil {
			return err
		}

		return db.CircleQuery(r.Ctx).Where("id", "=", circle.ID).Delete(tx)
	})
	if err != nil {
		return nil, err
	}
	return &CircleDeleteResponse{Success: true}, nil
})

type CircleAddUserRequest struct {
	CircleID int    `json:"circle_id" validate:"required"`
	User     string `json:"user" validate:"required"`

	Ctx    context.Context `inject:""`
	Update database.Update `inject:""`
}

var CircleAddUser = request.Handler(func(r *CircleAddUserRequest) (any, error) {
	uid := mustUserID(r.Ctx)
	err := r.Update(func(tx *sqlx.Tx) error {
		circle, err := db.CircleQuery(r.Ctx).
			Where("id", "=", r.CircleID).
			WhereHas("UserCircles", func(q *builder.Builder) *builder.Builder {
				return q.Where("user_id", "=", uid).Where("role", "=", "admin")
			}).First(tx)
		if err == sql.ErrNoRows || circle == nil {
			return request.NewHTTPError(fmt.Errorf("circle not found"), 404)
		}
		if err != nil {
			return err
		}

		userQuery := db.UserQuery(r.Ctx)
		if strings.Contains(r.User, "@") {
			userQuery = userQuery.Where("email", "=", r.User)
		} else {
			userQuery = userQuery.Where("username", "=", r.User)
		}
		users, err := userQuery.Get(tx)
		if err != nil {
			return err
		}
		if len(users) == 0 {
			return request.NewHTTPError(fmt.Errorf("user not found"), 404)
		}
		user := users[0]
		memberships, err := db.UserCircleQuery(r.Ctx).
			WithoutGlobalScope(mixins.SoftDeleteScope).
			Where("circle_id", "=", circle.ID).
			Where("user_id", "=", user.ID).
			Get(tx)
		if err != nil {
			return err
		}
		if len(memberships) > 0 {
			if memberships[0].DeletedAt != nil {
				memberships[0].DeletedAt = nil
				return model.SaveContext(r.Ctx, tx, memberships[0])
			}
			return nil
		}
		return model.SaveContext(r.Ctx, tx, &db.UserCircle{
			CircleID: circle.ID,
			UserID:   user.ID,
			Role:     "member",
		})
	})
	return nil, err
})

type CircleRemoveUserRequest struct {
	CircleID int `json:"circle_id" validate:"required"`
	UserID   int `json:"user_id" validate:"required"`

	Ctx    context.Context `inject:""`
	Update database.Update `inject:""`
}

var CircleRemoveUser = request.Handler(func(r *CircleRemoveUserRequest) (any, error) {
	uid := mustUserID(r.Ctx)
	err := r.Update(func(tx *sqlx.Tx) error {
		circle, err := db.CircleQuery(r.Ctx).
			Where("id", "=", r.CircleID).
			WhereHas("UserCircles", func(q *builder.Builder) *builder.Builder {
				return q.Where("user_id", "=", uid).Where("role", "=", "admin")
			}).First(tx)
		if err == sql.ErrNoRows || circle == nil {
			return request.NewHTTPError(fmt.Errorf("circle not found"), 404)
		}
		if err != nil {
			return err
		}

		return db.UserCircleQuery(r.Ctx).
			Where("circle_id", "=", circle.ID).
			Where("user_id", "=", r.UserID).
			Delete(tx)
	})
	return nil, err
})
