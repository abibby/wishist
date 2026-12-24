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
		if err := model.SaveContext(r.Ctx, tx, circle); err != nil {
			return err
		}

		userCircle := &db.UserCircle{
			UserID:   uid,
			CircleID: circle.ID,
			Role:     "admin",
		}
		return model.SaveContext(r.Ctx, tx, userCircle)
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

	for _, c := range circles {
		c.LoadUsers()
	}

	return CircleListResponse(circles), nil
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
			Where("circle_id", "=", circle.ID).
			Where("user_id", "=", user.ID).
			Get(tx)
		if err != nil {
			return err
		}
		if len(memberships) > 0 {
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
