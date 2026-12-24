package controller

import (
	"context"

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
